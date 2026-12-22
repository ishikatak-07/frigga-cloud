import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Modal from './ui/Modal';
import Input from './ui/Input';
import Select from './ui/Select';
import Button from './ui/Button';
import { roomFormSchema } from '../lib/validators';
import { ROOM_TYPES } from '../lib/rooms';

export default function RoomFormModal({ open, room, submitting, onClose, onSubmit }) {
  const isEditing = Boolean(room);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(roomFormSchema),
    defaultValues: {
      name: '',
      type: 'meeting_room',
      floor: 1,
      location: '',
      amenitiesText: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: room?.name || '',
        type: room?.type || 'meeting_room',
        floor: room?.floor || 1,
        location: room?.location || '',
        amenitiesText: (room?.amenities || []).join(', '),
        isActive: room?.isActive ?? true,
      });
    }
  }, [open, room, reset]);

  async function submitHandler(values) {
    const amenities = values.amenitiesText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const payload = {
      name: values.name,
      type: values.type,
      floor: values.floor,
      location: values.location,
      amenities,
      isActive: values.isActive,
    };

    if (!isEditing) {
      payload.capacity = values.type === 'boardroom' ? 12 : values.type === 'meeting_room' ? 8 : values.type === 'call_room' ? 2 : 1;
    }

    await onSubmit(payload, setError);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit room' : 'Add room'}
      description={
        isEditing
          ? 'Update room details or availability status.'
          : 'Create a new bookable workspace room.'
      }
      size="sm"
    >
      <form onSubmit={handleSubmit(submitHandler)} className="space-y-4">
        <Input
          label="Room name"
          placeholder="e.g. ROOM-1-FLOOR-1"
          error={errors.name?.message}
          {...register('name')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Resource type" error={errors.type?.message} {...register('type')}>
            {ROOM_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
          <Input
            label="Floor"
            type="number"
            min={1}
            error={errors.floor?.message}
            {...register('floor')}
          />
        </div>
        <Input
          label="Location"
          placeholder="e.g. Floor 1"
          error={errors.location?.message}
          {...register('location')}
        />
        <Input
          label="Amenities"
          placeholder="projector, whiteboard, video-conferencing"
          hint="Separate multiple amenities with commas."
          error={errors.amenitiesText?.message}
          {...register('amenitiesText')}
        />

        <label className="flex min-h-[44px] items-center gap-2.5 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 rounded-[2px] border-border accent-accent"
            {...register('isActive')}
          />
          Active and open for booking
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? 'Save changes' : 'Create room'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
