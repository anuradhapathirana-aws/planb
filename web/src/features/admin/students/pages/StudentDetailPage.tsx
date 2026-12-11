import { useRef, useState, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BookOpen,
  Briefcase,
  CalendarDays,
  Camera,
  CreditCard,
  Download,
  Eye,
  Factory,
  FileText,
  GraduationCap,
  IdCard,
  Languages,
  Loader2,
  Mail,
  MapPin,
  NotebookPen,
  Pencil,
  Phone,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import {
  useStudent,
  useDeleteStudent,
  useDeleteStudentPhoto,
  useOpenStudentCv,
  useOpenStudentDocument,
  useToggleBlockStudent,
  useUploadStudentPhoto,
} from '@/features/admin/students/hooks/useStudents';
import { StudentFormDialog } from '@/features/admin/students/components/StudentFormDialog';
import { CV_SOURCE_LABELS } from '@/features/admin/students/studentCvLabels';
import { formatBytes, formatDate, formatDateTime, initials, labelizeVisaStatus } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { paths } from '@/routes/paths';
import type { StudentActiveCv, StudentDocument } from '@shared/types/student';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png'];

export function StudentDetailPage() {
  const { id } = useParams();
  const studentId = Number(id);
  const navigate = useNavigate();
  const { data: student, isLoading } = useStudent(studentId);
  const toggleBlock = useToggleBlockStudent();
  const deleteStudent = useDeleteStudent();
  const uploadPhoto = useUploadStudentPhoto(studentId);
  const deletePhoto = useDeleteStudentPhoto(studentId);
  const openDocument = useOpenStudentDocument(studentId);
  const openCv = useOpenStudentCv();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const handlePhotoSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) {
      toast.error('Use a JPG or PNG image.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error('Image must be under 2 MB.');
      return;
    }
    uploadPhoto.mutate(file);
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!student) {
    return (
      <EmptyState icon={GraduationCap} title="Student not found" description="This record may have been removed." />
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumbs
        items={[
          { label: 'Students', href: paths.admin.students },
          { label: student.full_name ?? student.student_id },
        ]}
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="group relative">
              <Avatar className="size-14">
                <AvatarImage src={student.profile_photo_url ?? undefined} alt={student.full_name ?? student.student_id} />
                <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                  {initials(student.full_name ?? student.student_id)}
                </AvatarFallback>
              </Avatar>

              {(uploadPhoto.isPending || deletePhoto.isPending) && (
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
                  <Loader2 className="size-4 animate-spin text-white" />
                </div>
              )}

              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={handlePhotoSelected}
              />
              <button
                type="button"
                title="Change photo"
                onClick={() => photoInputRef.current?.click()}
                className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                <Camera className="size-3.5" />
              </button>
              {student.profile_photo_url && (
                <button
                  type="button"
                  title="Remove photo"
                  onClick={() => deletePhoto.mutate()}
                  className="absolute -top-1 -right-1 hidden size-5 items-center justify-center rounded-full border-2 border-background bg-destructive text-destructive-foreground shadow-sm group-hover:flex hover:bg-destructive/90"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold">{student.full_name ?? 'Not registered yet'}</h1>
                <Badge variant={student.is_registered ? 'success' : 'secondary'}>
                  {student.is_registered ? 'Registered' : 'Pending'}
                </Badge>
                {student.is_blocked && <Badge variant="destructive">Blocked</Badge>}
              </div>
              <p className="text-sm text-muted-foreground">{student.student_id}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="size-3.5" /> Edit
            </Button>
            <Button size="sm" variant="outline" onClick={() => setBlockConfirmOpen(true)}>
              {student.is_blocked ? (
                <>
                  <ShieldCheck className="size-3.5" /> Unblock
                </>
              ) : (
                <>
                  <ShieldOff className="size-3.5" /> Block
                </>
              )}
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setDeleteConfirmOpen(true)}>
              <Trash2 className="size-3.5" /> Delete
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="progress">Course Progress</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="orders">Premium Orders</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-3">
          <Card>
            <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
              <InfoRow icon={Mail} label="Email" value={student.email} />
              <InfoRow icon={Phone} label="Contact number" value={student.contact_number} />
              <InfoRow icon={MapPin} label="Address" value={student.address} />
              <InfoRow icon={CalendarDays} label="Date of birth" value={formatDate(student.date_of_birth)} />
              <InfoRow icon={GraduationCap} label="Highest qualification" value={student.highest_qualification} />
              <InfoRow icon={Factory} label="Industry" value={student.industry?.name} />
              <InfoRow icon={IdCard} label="Profession" value={student.profession?.name} />
              <InfoRow icon={CreditCard} label="Visa status" value={labelizeVisaStatus(student.visa_status)} />
              <InfoRow
                icon={Languages}
                label="Languages spoken"
                value={student.languages_spoken.length > 0 ? student.languages_spoken.join(', ') : null}
              />
              <InfoRow
                icon={NotebookPen}
                label="Bio"
                value={student.bio}
                className="sm:col-span-2"
                multiline
              />

              <Separator className="sm:col-span-2" />

              <CvRow
                cv={student.active_cv}
                onOpen={() => {
                  if (student.active_cv) openCv.mutate({ id: student.id, source: student.active_cv.source });
                }}
                opening={openCv.isPending}
              />
              <DocumentRow
                icon={Video}
                label="Profile video"
                document={student.profile_video}
                onOpen={() => openDocument.mutate('profile-video')}
                opening={openDocument.isPending && openDocument.variables === 'profile-video'}
              />

              <Separator className="sm:col-span-2" />

              <InfoRow icon={CalendarDays} label="Registered on" value={formatDateTime(student.registered_at)} />
              <InfoRow icon={CalendarDays} label="Record created" value={formatDateTime(student.created_at)} />
              {student.imported_by && <InfoRow icon={CalendarDays} label="Imported by" value={student.imported_by} />}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="progress" className="mt-3">
          <EmptyState
            icon={BookOpen}
            title="Course progress — coming soon"
            description="Phase and topic completion, assessment scores and time spent will appear here once the Course Module ships."
          />
        </TabsContent>

        <TabsContent value="payments" className="mt-3">
          <EmptyState
            icon={CreditCard}
            title="Payments — coming soon"
            description="Card payments and bank transfer history will appear here once the Payments module ships."
          />
        </TabsContent>

        <TabsContent value="orders" className="mt-3">
          <EmptyState
            icon={Briefcase}
            title="Premium service orders — coming soon"
            description="Purchased career services and fulfillment status will appear here once the Premium Services module ships."
          />
        </TabsContent>
      </Tabs>

      <StudentFormDialog open={editOpen} onOpenChange={setEditOpen} student={student} />

      <ConfirmDialog
        open={blockConfirmOpen}
        onOpenChange={setBlockConfirmOpen}
        title={student.is_blocked ? 'Unblock this student?' : 'Block this student?'}
        description={
          student.is_blocked
            ? 'They will regain access to the mobile app.'
            : 'They will lose access to the mobile app immediately.'
        }
        confirmLabel={student.is_blocked ? 'Unblock' : 'Block'}
        variant={student.is_blocked ? 'default' : 'destructive'}
        isLoading={toggleBlock.isPending}
        onConfirm={() =>
          toggleBlock.mutate(
            { id: student.id, block: !student.is_blocked },
            { onSuccess: () => setBlockConfirmOpen(false) },
          )
        }
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete this student record?"
        description="This removes the student from the active list. This can be recovered by support if needed."
        confirmLabel="Delete"
        variant="destructive"
        isLoading={deleteStudent.isPending}
        onConfirm={() =>
          deleteStudent.mutate(student.id, {
            onSuccess: () => navigate(paths.admin.students),
          })
        }
      />
    </div>
  );
}

/**
 * A private file on the record. There is no URL to link to by design — the View
 * button mints a fresh short-lived signed link at the moment of the click.
 */
function DocumentRow({
  icon: Icon,
  label,
  document,
  onOpen,
  opening,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  document: StudentDocument;
  onOpen: () => void;
  opening: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{document.has_file ? document.file_name : '—'}</p>
      </div>
      {document.has_file && (
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-xs text-muted-foreground">{formatBytes(document.file_size_bytes)}</span>
          <Button size="xs" variant="outline" onClick={onOpen} disabled={opening}>
            {opening ? <Loader2 className="size-3.5 animate-spin" /> : <Eye className="size-3.5" />} View
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * The student's one CV — an uploaded PDF or one they built in the portal. Staff
 * see only the one in use; the student chooses it in the portal.
 */
function CvRow({
  cv,
  onOpen,
  opening,
}: {
  cv: StudentActiveCv | null;
  onOpen: () => void;
  opening: boolean;
}) {
  const detail = !cv
    ? '—'
    : cv.source === 'uploaded'
      ? (cv.file_name ?? 'Uploaded PDF')
      : `Built in the portal · saved ${formatDateTime(cv.updated_at)}`;

  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
        <FileText className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          CV
          {cv && (
            <Badge variant={cv.source === 'built' ? 'accent' : 'secondary'} className="px-1.5 py-0 text-[10px]">
              {CV_SOURCE_LABELS[cv.source]}
            </Badge>
          )}
        </p>
        <p className="truncate text-sm font-medium" title={detail}>
          {detail}
        </p>
      </div>
      {cv && (
        <Button size="xs" variant="outline" className="shrink-0" onClick={onOpen} disabled={opening}>
          {opening ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : cv.source === 'built' ? (
            <Download className="size-3.5" />
          ) : (
            <Eye className="size-3.5" />
          )}{' '}
          {cv.source === 'built' ? 'Download' : 'View'}
        </Button>
      )}
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
  className,
  multiline = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | null | undefined;
  className?: string;
  /** Wraps instead of truncating — for free text like the bio, not for a name. */
  multiline?: boolean;
}) {
  return (
    <div className={cn('flex items-start gap-3', className)}>
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn('text-sm font-medium', multiline ? 'break-words whitespace-pre-line' : 'truncate')}>
          {value || '—'}
        </p>
      </div>
    </div>
  );
}
