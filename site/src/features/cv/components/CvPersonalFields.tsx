import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CvField } from '@/features/cv/components/CvFormParts';
import { CV_LIMITS, type StudentCvValues } from '@shared/schemas/cv';

/** Today as `YYYY-MM-DD`: a date of birth must be in the past. */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Name, job title, contact details and the profile paragraph. Filled from the
 * student's profile the first time; from then on the CV's own copy — a phone
 * number tailored for employers here does not change the account's.
 */
export function CvPersonalFields() {
  const { t } = useTranslation();
  const {
    register,
    formState: { errors },
  } = useFormContext<StudentCvValues>();

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <CvField id="cv-full_name" label={t('cv.fullName')} required error={errors.full_name?.message}>
          <Input
            id="cv-full_name"
            autoComplete="name"
            placeholder={t('cv.fullNamePlaceholder')}
            aria-invalid={errors.full_name ? true : undefined}
            {...register('full_name')}
          />
        </CvField>

        <CvField id="cv-headline" label={t('cv.headline')} error={errors.headline?.message}>
          <Input
            id="cv-headline"
            autoComplete="organization-title"
            placeholder={t('cv.headlinePlaceholder')}
            aria-invalid={errors.headline ? true : undefined}
            {...register('headline')}
          />
        </CvField>

        <CvField id="cv-email" label={t('cv.email')} error={errors.email?.message}>
          <Input
            id="cv-email"
            type="email"
            autoComplete="email"
            placeholder={t('cv.emailPlaceholder')}
            aria-invalid={errors.email ? true : undefined}
            {...register('email')}
          />
        </CvField>

        <CvField id="cv-phone" label={t('cv.phone')} error={errors.phone?.message}>
          <Input
            id="cv-phone"
            type="tel"
            autoComplete="tel"
            placeholder={t('cv.phonePlaceholder')}
            aria-invalid={errors.phone ? true : undefined}
            {...register('phone')}
          />
        </CvField>

        <CvField id="cv-address" label={t('cv.address')} error={errors.address?.message} className="space-y-1.5 sm:col-span-2">
          <Input
            id="cv-address"
            autoComplete="street-address"
            placeholder={t('cv.addressPlaceholder')}
            aria-invalid={errors.address ? true : undefined}
            {...register('address')}
          />
        </CvField>

        <CvField id="cv-nationality" label={t('cv.nationality')} error={errors.nationality?.message}>
          <Input
            id="cv-nationality"
            placeholder={t('cv.nationalityPlaceholder')}
            aria-invalid={errors.nationality ? true : undefined}
            {...register('nationality')}
          />
        </CvField>

        <CvField id="cv-date_of_birth" label={t('cv.dateOfBirth')} error={errors.date_of_birth?.message}>
          <Input
            id="cv-date_of_birth"
            type="date"
            autoComplete="bday"
            max={today()}
            aria-invalid={errors.date_of_birth ? true : undefined}
            {...register('date_of_birth')}
          />
        </CvField>
      </div>

      <CvField id="cv-summary" label={t('cv.summary')} error={errors.summary?.message} hint={t('cv.summaryHint')}>
        <Textarea
          id="cv-summary"
          rows={4}
          maxLength={CV_LIMITS.summary}
          placeholder={t('cv.summaryPlaceholder')}
          aria-invalid={errors.summary ? true : undefined}
          {...register('summary')}
        />
      </CvField>
    </div>
  );
}
