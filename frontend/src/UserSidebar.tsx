import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import type { UserDTO } from '@planning-poker/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

interface UserSidebarProps {
  me: UserDTO | undefined;
  displayName: string;
  onSaveName: (name: string) => void;
  onToggleEstimating: () => void;
  onToggleFacilitator: () => void;
  onLeave: () => void;
}

export function UserSidebar({
  me,
  displayName,
  onSaveName,
  onToggleEstimating,
  onToggleFacilitator,
  onLeave,
}: UserSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(displayName);

  if (collapsed) {
    return (
      <div className="flex w-12 shrink-0 flex-col items-center border-r border-border py-3">
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Expand sidebar"
          onClick={() => {
            setCollapsed(false);
          }}
        >
          <ChevronRight />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-56 shrink-0 flex-col gap-4 border-r border-border p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">You</span>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Collapse sidebar"
          onClick={() => {
            setCollapsed(true);
          }}
        >
          <ChevronLeft />
        </Button>
      </div>

      {isEditingName ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (nameDraft.trim().length > 0) {
              onSaveName(nameDraft);
            }
            setIsEditingName(false);
          }}
        >
          <Input
            autoFocus
            value={nameDraft}
            onChange={(e) => {
              setNameDraft(e.target.value);
            }}
            onBlur={() => {
              if (nameDraft.trim().length > 0) {
                onSaveName(nameDraft);
              }
              setIsEditingName(false);
            }}
          />
        </form>
      ) : (
        <button
          type="button"
          className="flex items-center justify-between gap-2 rounded-lg border border-border px-2.5 py-1.5 text-left text-sm font-medium hover:bg-muted"
          onClick={() => {
            setNameDraft(displayName);
            setIsEditingName(true);
          }}
        >
          {displayName || '(no name yet)'}
          <Pencil className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      )}

      {me && (
        <>
          <div className="flex items-center justify-center gap-2 text-sm">
            <span className={!me.isEstimating ? 'font-medium' : 'text-muted-foreground'}>
              Spectator
            </span>
            <Switch checked={me.isEstimating} onCheckedChange={onToggleEstimating} />
            <span className={me.isEstimating ? 'font-medium' : 'text-muted-foreground'}>
              Estimator
            </span>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={onToggleFacilitator}>
            {me.isFacilitator ? 'Step down as Facilitator' : 'Take the reins'}
          </Button>

          <Button type="button" variant="outline" size="sm" className="mt-auto" onClick={onLeave}>
            Leave Room
          </Button>
        </>
      )}
    </div>
  );
}
