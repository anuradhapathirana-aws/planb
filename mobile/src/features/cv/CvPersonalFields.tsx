import { Pressable, View } from 'react-native';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Camera, Info } from '@/components/icons';
import { CV_LIMITS, type StudentCvValues } from '@shared/schemas/cv';
import { colors } from '@shared/theme/tokens';
import { Avatar } from '@/components/ui/Avatar';
import { DateField } from '@/components/ui/DateField';
import { Text } from '@/components/ui/Text';
import { setCvData } from './useCv';
import { CvTextField } from './CvFields';
import { useProfilePhoto } from '@/features/profile/useProfilePhoto';

/**
 * The CV's photo, which IS the profile photo: changing it here changes the
 * profile too. It saves on its own through the profile endpoint, apart from
 * the CV form, so a new photo never waits on — or discards — CV edits.
 */
export function CvPhotoRow({ photoUrl, name }: { photoUrl: string | null; name: string }) {
  const { t } = useTranslation();
  const photo = useProfilePhoto((student) =>
    setCvData((cv) => ({ ...cv, photo_url: student.profile_photo_url ?? null })),
  );

  return (
    <View className="flex-row items-center gap-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('profile.changePhotoAction')}
        disabled={!photo.canPick || photo.pending}
        onPress={() => photo.chooseSource(photoUrl !== null)}
        className="active:opacity-80"
      >
        <Avatar uri={photoUrl} name={name} size={64} />
        {photo.canPick ? (
          <View className="absolute -bottom-1 -right-1 h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-accent">
            <Camera size={13} color={colors['accent-foreground']} />
          </View>
        ) : null}
      </Pressable>

      <View className="flex-1 gap-0.5">
        {photo.canPick ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => photo.chooseSource(photoUrl !== null)}
            disabled={photo.pending}
            hitSlop={8}
            className="self-start"
          >
            <Text className="font-semibold text-primary">
              {photo.pending ? t('common.loading') : t('profile.changePhotoAction')}
            </Text>
          </Pressable>
        ) : (
          <View className="flex-row items-start gap-2">
            <Info size={14} color={colors['muted-foreground']} />
            <Text variant="caption" className="flex-1 leading-5">
              {t('profile.photoUnavailable')}
            </Text>
          </View>
        )}
        <Text variant="caption" className="leading-5">
          {t('cv.photoShared')}
        </Text>
      </View>
    </View>
  );
}

/**
 * Name, job title, contact details and the profile paragraph. Filled from the
 * student's profile the first time; from then on the CV's own copy — a phone
 * number tailored for employers here does not change the account's.
 */
export function CvPersonalFields() {
  const { t } = useTranslation();
  const { control } = useFormContext<StudentCvValues>();

  return (
    <View className="gap-3">
      <CvTextField
        name="full_name"
        label={t('cv.fullName')}
        placeholder={t('cv.fullNamePlaceholder')}
        required
        autoCapitalize="words"
        autoComplete="name"
      />
      <CvTextField
        name="headline"
        label={t('cv.headline')}
        placeholder={t('cv.headlinePlaceholder')}
        autoCapitalize="words"
      />
      <CvTextField
        name="email"
        label={t('cv.email')}
        placeholder={t('cv.emailPlaceholder')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <CvTextField
        name="phone"
        label={t('cv.phone')}
        placeholder={t('cv.phonePlaceholder')}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <CvTextField
        name="address"
        label={t('cv.address')}
        placeholder={t('cv.addressPlaceholder')}
        autoCapitalize="words"
      />
      {/* Two short values, so they share a line. */}
      <View className="flex-row items-start gap-2.5">
        <View className="flex-1">
          <CvTextField
            name="nationality"
            label={t('cv.nationality')}
            placeholder={t('cv.nationalityPlaceholder')}
            autoCapitalize="words"
          />
        </View>

        <View className="flex-1">
          <Controller
            control={control}
            name="date_of_birth"
            render={({ field, fieldState }) => (
              <DateField
                label={t('cv.dateOfBirth')}
                placeholder={t('cv.dobPlaceholder')}
                value={field.value === '' ? null : field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
                maximumDate={new Date()}
              />
            )}
          />
        </View>
      </View>

      <CvTextField
        name="summary"
        label={t('cv.summary')}
        placeholder={t('cv.summaryPlaceholder')}
        hint={t('cv.summaryHint')}
        multiline
        maxLength={CV_LIMITS.summary}
      />
    </View>
  );
}
