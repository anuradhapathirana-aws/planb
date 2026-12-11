import { Download, ExternalLink, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CV_SOURCE_LABELS } from '@/features/admin/students/studentCvLabels';
import type { StudentActiveCv } from '@shared/types/student';

/**
 * A student's one CV in a list row: what kind it is, and a button to open it.
 * An uploaded PDF opens in a new tab; a built CV downloads as a PDF — so the
 * icon says which will happen.
 */
export function StudentCvCell({
  cv,
  opening,
  onOpen,
}: {
  cv: StudentActiveCv | null;
  opening: boolean;
  onOpen: () => void;
}) {
  if (!cv) return <span className="text-sm text-muted-foreground">—</span>;

  const label = cv.source === 'built' ? 'Download CV' : 'Open CV';
  const Icon = cv.source === 'built' ? Download : ExternalLink;

  return (
    // The button must not also trigger the row's own click (open the student).
    <div className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
      <Badge variant={cv.source === 'built' ? 'accent' : 'secondary'}>{CV_SOURCE_LABELS[cv.source]}</Badge>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={label} disabled={opening} onClick={onOpen}>
            {opening ? <Loader2 className="size-3.5 animate-spin" /> : <Icon className="size-3.5" />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </div>
  );
}
