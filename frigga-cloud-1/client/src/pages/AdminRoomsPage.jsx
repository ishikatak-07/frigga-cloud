import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, DoorOpen } from 'lucide-react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { useRooms } from '../hooks/useRooms';
import { createRoom, updateRoom, deleteRoom } from '../api/rooms';
import { parseApiError, applyFieldErrors } from '../lib/errors';
import { ROOM_TYPES, getRoomTypeLabel } from '../lib/rooms';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import Modal from '../components/ui/Modal';
import RoomFormModal from '../components/RoomFormModal';

export default function AdminRoomsPage() {
  const [typeFilter, setTypeFilter] = useState('');
  const [floorFilter, setFloorFilter] = useState('');

  const filters = useMemo(
    () => ({
      includeInactive: 'true',
      type: typeFilter || undefined,
      floor: floorFilter || undefined,
    }),
    [typeFilter, floorFilter]
  );

  const { rooms, loading, error, reload } = useRooms(filters);

  const [formOpen, setFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  function openCreate() {
    setEditingRoom(null);
    setFormOpen(true);
  }

  function openEdit(room) {
    setEditingRoom(room);
    setFormOpen(true);
  }

  async function handleSave(payload, setError) {
    setSubmitting(true);
    try {
      if (editingRoom) {
        await updateRoom(editingRoom._id, payload);
        toast.success('Room updated');
      } else {
        await createRoom(payload);
        toast.success('Room created');
      }
      setFormOpen(false);
      reload();
    } catch (err) {
      const parsed = parseApiError(err);
      applyFieldErrors(parsed.fieldErrors, setError);
      toast.error(parsed.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRoom(deleteTarget._id);
      toast.success('Room deleted');
      setDeleteTarget(null);
      reload();
    } catch (err) {
      const parsed = parseApiError(err);
      toast.error(parsed.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl sm:text-4xl font-medium text-ink">Manage rooms</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Add new spaces, assign resource types and floors, or deactivate rooms.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add room
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 max-w-lg">
        <Select
          label="Resource type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="">All types</option>
          {ROOM_TYPES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>

        <Select
          label="Floor"
          value={floorFilter}
          onChange={(e) => setFloorFilter(e.target.value)}
        >
          <option value="">All floors</option>
          {Array.from({ length: 10 }, (_, idx) => idx + 1).map((num) => (
            <option key={num} value={String(num)}>
              Floor {num}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-16 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : rooms.length === 0 ? (
        <EmptyState
          icon={DoorOpen}
          title="No rooms match"
          description="Try clearing a filter or add a new workspace room."
          action={
            <Button size="sm" onClick={openCreate}>
              Add room
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-md border border-border bg-surface shadow-subtle">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-muted/60 text-xs font-medium text-ink-muted">
                <th className="px-5 py-3">Room</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Floor</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rooms.map((room) => (
                <tr key={room._id} className="hover:bg-canvas/50 transition-colors duration-150">
                  <td className="px-5 py-4 font-medium text-ink">{room.name}</td>
                  <td className="px-5 py-4 text-ink-muted">{getRoomTypeLabel(room.type)}</td>
                  <td className="px-5 py-4 text-ink-muted">
                    {room.floor ? `Floor ${room.floor}` : room.location}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={clsx(
                        'inline-flex rounded-sm px-2 py-0.5 text-xs font-medium',
                        room.isActive
                          ? 'bg-success-soft text-success'
                          : 'bg-surface-muted text-ink-muted'
                      )}
                    >
                      {room.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit ${room.name}`}
                        onClick={() => openEdit(room)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${room.name}`}
                        onClick={() => setDeleteTarget(room)}
                        className="text-danger hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RoomFormModal
        open={formOpen}
        room={editingRoom}
        submitting={submitting}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSave}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete room"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}"? Rooms with active upcoming bookings cannot be removed.`
            : undefined
        }
        size="sm"
      >
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
          >
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={confirmDelete}>
            {deleting ? 'Deleting...' : 'Delete room'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
