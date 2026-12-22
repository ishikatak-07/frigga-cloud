const Room = require('../models/Room');
const Booking = require('../models/Booking');
const BookingEvent = require('../models/BookingEvent');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { buildBookingSlots, parseUtcIso } = require('../utils/slots');
const { runInTransaction } = require('../utils/transaction');
const { sendBookingConfirmation } = require('../utils/mailer');

const DEFAULT_MODEL = 'gemini-2.5-flash';
const OFF_TOPIC_REPLY =
  'I can only help with Roomline bookings, room availability, resource types, and scheduling suggestions. Try asking me to find or book a meeting room, boardroom, focus pod, individual room, or call room.';

function formatUtcOffset(tzOffsetMinutes = 0) {
  const totalMinutes = -tzOffsetMinutes;
  const sign = totalMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(totalMinutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

function getLocalDateStrings(now, tzOffsetMinutes = 0) {
  const localMs = now.getTime() - tzOffsetMinutes * 60 * 1000;
  const localToday = new Date(localMs);
  const localTomorrow = new Date(localMs + 24 * 60 * 60 * 1000);
  const fmt = (d) => d.toISOString().slice(0, 10);
  const fmtTime = (d) => d.toISOString().slice(11, 16);
  return {
    todayDate: fmt(localToday),
    tomorrowDate: fmt(localTomorrow),
    localTime: fmtTime(localToday),
  };
}

function buildSystemInstruction({
  roomsSummary,
  busySummary,
  upcomingSummary,
  nowIso,
  timezone,
  tzOffsetMinutes,
  localNow,
}) {
  const offsetLabel = formatUtcOffset(tzOffsetMinutes);
  const { todayDate, tomorrowDate, localTime } = getLocalDateStrings(
    new Date(nowIso),
    tzOffsetMinutes
  );

  return [
    'You are Roomline Assistant, a concise, accurate, full-fledged room booking assistant.',
    'STRICT SCOPE & INTENT CLASSIFICATION:',
    'Classify every user message into one exact "intent":',
    '1. "list_bookings": user asks about their own upcoming/scheduled/existing bookings or meetings (e.g. "what are my upcoming bookings", "my schedule", "what did I book"). Set "suggestions": [], "autoBook": false, and write a brief natural summary in "reply".',
    '2. "check_availability": user asks to find, tell, show, list, or suggest available/free rooms, or asks if a specific room/type/floor is free. Return up to 5 FREE matching rooms in "suggestions" (never suggest busy rooms). Set "autoBook": false.',
    '3. "book": user explicitly asks you to book/reserve a room on their behalf NOW with date, time, and room/type/floor (including follow-ups referencing [Shown options: ...] in history). Return the requested room in "suggestions" and set "autoBook": true.',
    '4. "help": questions about how Roomline works (booking hours 7 AM-8 PM, 30-min slots, resource types, rescheduling, cancelling, email confirmation). Set "suggestions": [], "autoBook": false.',
    '5. "off_topic": ANY unrelated query (coding, weather, math, jokes, trivia, news, etc.). Set "offTopic": true, "suggestions": [], "autoBook": false, and set "reply" to a polite refusal.',
    'TYPOS & NATURAL LANGUAGE:',
    '- Understand typos and casual phrasing naturally ("ell" = "tell", "board rooms" = boardroom, "focus pods" = focus_pod, "call rooms" = call_room, "individual" = individual_room, "meeting rooms" = meeting_room).',
    'TIME CONVERSION RULES:',
    `- Current UTC time: ${nowIso}`,
    `- User timezone: ${timezone || 'UTC'} (${offsetLabel})`,
    `- User local now: ${localNow || `${todayDate} ${localTime}`} (${offsetLabel})`,
    `- User local TODAY date: ${todayDate}`,
    `- User local TOMORROW date: ${tomorrowDate}`,
    '- Convert local times accurately to UTC ISO 8601 strings ending with "Z", aligned to 30-minute boundaries (:00 or :30), strictly in the future.',
    '- If user gives a start time without an end time/duration, assume 60 minutes.',
    '- If user gives a date without a time, assume 09:00 to 10:00 local time.',
    '- Mention local times clearly in "reply" (not raw UTC unless asked).',
    '- Typical booking hours in user local time are 7:00 AM to 8:00 PM.',
    'ROOM RULES:',
    '- ONLY use exact _id as roomId and exact name as roomName from AVAILABLE ROOMS.',
    '- Check WORKSPACE BUSY SLOTS before recommending any room in "check_availability".',
    'AVAILABLE ROOMS (JSON):',
    JSON.stringify(roomsSummary),
    'WORKSPACE BUSY SLOTS - NEXT 14 DAYS (JSON):',
    JSON.stringify(busySummary),
    'USER UPCOMING CONFIRMED BOOKINGS (JSON):',
    JSON.stringify(upcomingSummary),
    'Respond ONLY with a valid JSON object matching this shape:',
    '{"intent":"list_bookings"|"check_availability"|"book"|"help"|"off_topic","offTopic":boolean,"reply":string,"autoBook":boolean,"suggestions":[{"roomId":string,"roomName":string,"roomType":string,"floor":number,"title":string,"startTime":string,"endTime":string,"reason":string}]}',
  ].join('\n');
}

function parseModelJson(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callGemini({ systemInstruction, history, message }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AppError('AI assistant is not configured. Add GEMINI_API_KEY to server/.env.', 503);
  }

  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [];
  for (const item of history) {
    const role = item.role === 'assistant' ? 'model' : 'user';
    if (contents.length === 0 && role === 'model') continue;
    if (contents.length > 0 && contents[contents.length - 1].role === role) {
      contents[contents.length - 1].parts[0].text += `\n${item.text}`;
    } else {
      contents.push({ role, parts: [{ text: item.text }] });
    }
  }
  if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
    contents[contents.length - 1].parts[0].text += `\n${message}`;
  } else {
    contents.push({ role: 'user', parts: [{ text: message }] });
  }

  const body = JSON.stringify({
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  });

  let response;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (response.ok || (response.status !== 429 && response.status !== 503)) {
      break;
    }
    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('Gemini API error:', response.status, errText.slice(0, 300));
    if (response.status === 429) {
      throw new AppError(
        'AI rate limit reached on the free plan. Wait a few seconds and try again, or click Book on a suggestion above.',
        429
      );
    }
    throw new AppError('AI assistant could not process your request right now.', 502);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseModelJson(text);
}

async function validateSuggestions(rawSuggestions, roomMap, roomNameMap) {
  if (!Array.isArray(rawSuggestions)) return [];

  const seen = new Set();
  const verified = [];

  for (const item of rawSuggestions) {
    if (verified.length >= 5) break;

    const room =
      roomMap.get(String(item.roomId)) ||
      roomNameMap.get(String(item.roomName || '').toUpperCase());
    if (!room || !item.startTime || !item.endTime) continue;

    const start = parseUtcIso(item.startTime);
    const end = parseUtcIso(item.endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    if (end.getTime() <= start.getTime() || start.getTime() <= Date.now()) continue;

    const slots = buildBookingSlots(start, end);
    if (!slots || slots.length === 0) continue;

    const dedupeKey = `${room._id.toString()}-${start.toISOString()}-${end.toISOString()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const conflict = await Booking.exists({
      room: room._id,
      status: 'confirmed',
      startTime: { $lt: end },
      endTime: { $gt: start },
    });

    verified.push({
      roomId: room._id.toString(),
      roomName: room.name,
      roomType: room.type,
      floor: room.floor,
      location: room.location,
      title: String(item.title || 'Room booking').trim().slice(0, 150),
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      reason: String(item.reason || '').slice(0, 200),
      available: !conflict,
    });
  }

  return verified;
}

const chat = asyncHandler(async (req, res) => {
  const { message, history, timezone, tzOffsetMinutes = 0, localNow } = req.body;

  const now = new Date();
  const twoWeeksLater = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [rooms, upcomingBookings, busyBookings] = await Promise.all([
    Room.find({ isActive: true }).sort({ floor: 1, name: 1 }).lean(),
    Booking.find({
      user: req.user._id,
      status: 'confirmed',
      endTime: { $gt: now },
    })
      .populate('room', 'name type floor location')
      .sort({ startTime: 1 })
      .limit(15)
      .lean(),
    Booking.find({
      status: 'confirmed',
      startTime: { $lt: twoWeeksLater },
      endTime: { $gt: now },
    })
      .select('room startTime endTime')
      .sort({ startTime: 1 })
      .limit(200)
      .lean(),
  ]);

  const roomMap = new Map(rooms.map((r) => [r._id.toString(), r]));
  const roomNameMap = new Map(rooms.map((r) => [r.name.toUpperCase(), r]));

  const roomsSummary = rooms.map((r) => ({
    _id: r._id.toString(),
    name: r.name,
    type: r.type,
    floor: r.floor,
  }));

  const busySummary = busyBookings.map((b) => ({
    roomId: b.room.toString(),
    start: b.startTime.toISOString(),
    end: b.endTime.toISOString(),
  }));

  const upcomingCards = upcomingBookings.map((b) => ({
    _id: b._id.toString(),
    title: b.title,
    roomName: b.room?.name || 'Room',
    roomType: b.room?.type || 'meeting_room',
    floor: b.room?.floor,
    location: b.room?.location,
    startTime: b.startTime.toISOString(),
    endTime: b.endTime.toISOString(),
    status: b.status,
  }));

  const systemInstruction = buildSystemInstruction({
    roomsSummary,
    busySummary,
    upcomingSummary: upcomingCards,
    nowIso: now.toISOString(),
    timezone,
    tzOffsetMinutes,
    localNow,
  });

  const aiResult = await callGemini({ systemInstruction, history, message });
  if (!aiResult) {
    throw new AppError('AI assistant returned an invalid response. Please try again.', 502);
  }

  const intent = aiResult.offTopic ? 'off_topic' : aiResult.intent || 'check_availability';

  if (intent === 'off_topic' || aiResult.offTopic) {
    return res.status(200).json({
      success: true,
      data: {
        intent: 'off_topic',
        offTopic: true,
        reply: aiResult.reply || OFF_TOPIC_REPLY,
        suggestions: [],
        bookings: [],
        booked: null,
      },
    });
  }

  if (intent === 'list_bookings') {
    const reply =
      upcomingCards.length === 0
        ? "You don't have any upcoming confirmed bookings."
        : `You have ${upcomingCards.length} upcoming confirmed ${
            upcomingCards.length === 1 ? 'booking' : 'bookings'
          }.`;
    return res.status(200).json({
      success: true,
      data: {
        intent: 'list_bookings',
        offTopic: false,
        reply,
        suggestions: [],
        bookings: upcomingCards,
        booked: null,
      },
    });
  }

  if (intent === 'help') {
    return res.status(200).json({
      success: true,
      data: {
        intent: 'help',
        offTopic: false,
        reply: aiResult.reply || 'I can help you check availability, list your bookings, or reserve a room.',
        suggestions: [],
        bookings: [],
        booked: null,
      },
    });
  }

  const allSuggestions = await validateSuggestions(
    aiResult.suggestions,
    roomMap,
    roomNameMap
  );
  const availableSuggestions = allSuggestions.filter((s) => s.available);

  let booked = null;
  let reply = aiResult.reply || 'Here are the best matching options I found.';
  let returnedSuggestions = availableSuggestions.length > 0 ? availableSuggestions : allSuggestions;

  if (intent === 'book' || aiResult.autoBook) {
    const firstAvailable = availableSuggestions[0];
    if (firstAvailable) {
      const start = parseUtcIso(firstAvailable.startTime);
      const end = parseUtcIso(firstAvailable.endTime);
      const slots = buildBookingSlots(start, end);

      try {
        const created = await runInTransaction(async (session) => {
          const [doc] = await Booking.create(
            [
              {
                room: firstAvailable.roomId,
                user: req.user._id,
                title: firstAvailable.title,
                startTime: start,
                endTime: end,
                slots,
                status: 'confirmed',
              },
            ],
            { session }
          );

          await BookingEvent.create(
            [
              {
                booking: doc._id,
                user: req.user._id,
                action: 'created',
                meta: {
                  roomId: firstAvailable.roomId,
                  startTime: start.toISOString(),
                  endTime: end.toISOString(),
                  source: 'ai_assistant',
                },
              },
            ],
            { session }
          );

          return doc;
        });

        await created.populate('room', 'name capacity location type floor');
        await created.populate('user', 'name email role');

        sendBookingConfirmation({
          to: created.user.email,
          name: created.user.name,
          title: created.title,
          roomName: created.room.name,
          roomType: created.room.type,
          location: created.room.location,
          startTime: created.startTime,
          endTime: created.endTime,
        }).catch((err) => {
          console.error('Failed to send confirmation email:', err.message);
        });

        booked = created.toJSON();
        returnedSuggestions = [];
        reply = `Booked ${firstAvailable.roomName} for you and sent a confirmation email.`;
      } catch (err) {
        if (err && err.code === 11000) {
          reply = `${firstAvailable.roomName} was just taken for that slot. Please try another option.`;
          returnedSuggestions = availableSuggestions.filter(
            (s) => s.roomId !== firstAvailable.roomId || s.startTime !== firstAvailable.startTime
          );
        } else {
          throw err;
        }
      }
    } else if (allSuggestions.length > 0) {
      reply = 'Those slots are currently booked. Try asking for a nearby time or another floor.';
    }
  } else if (allSuggestions.length > 0 && availableSuggestions.length === 0) {
    reply = 'The matching rooms are already booked for that time. Try another time or floor.';
  }

  return res.status(200).json({
    success: true,
    data: {
      intent,
      offTopic: false,
      reply,
      suggestions: returnedSuggestions,
      bookings: [],
      booked,
    },
  });
});

module.exports = { chat };
