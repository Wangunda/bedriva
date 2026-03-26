import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { appFonts, theme } from '../constants/theme';
import { UploadCategory } from '../types';
import { pickImage, uploadPickedImage } from '../services/imageUpload';
import Button from './Button';

type ImageUploadFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  uploadCategory: UploadCategory;
  helperText?: string;
  optional?: boolean;
  allowClear?: boolean;
  aspect?: [number, number];
  previewVariant?: 'avatar' | 'landscape';
  placeholderTitle: string;
  placeholderText: string;
  onUploadingChange?: (uploading: boolean) => void;
};

export default function ImageUploadField({
  label,
  value,
  onChange,
  uploadCategory,
  helperText,
  optional = false,
  allowClear = true,
  aspect,
  previewVariant = 'landscape',
  placeholderTitle,
  placeholderText,
  onUploadingChange,
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  // Prevent state updates after the component unmounts (e.g. user navigates
  // away while an upload is still in flight).
  const mountedRef = useRef(true);
  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    onUploadingChange?.(uploading);
  }, [onUploadingChange, uploading]);

  async function handlePick(source: 'camera' | 'library') {
    if (!mountedRef.current) return;
    setFeedback(null);
    setIsError(false);

    // ── Phase 1: permission check + launch picker ────────────────────────
    // We deliberately do NOT set uploading=true here — the camera/library UI
    // is open and the user hasn't picked anything yet. Showing a spinner now
    // would be confusing and would block the Save button unnecessarily.
    let asset;
    try {
      asset = await pickImage(source, aspect);
    } catch (error) {
      // Permission was denied or permanently blocked.  Show a dismissible
      // dialog so the user can read the Settings guidance before acting.
      const message =
        error instanceof Error ? error.message : 'Permission required to access media.';
      Alert.alert(
        source === 'camera' ? 'Camera Permission Required' : 'Photo Library Permission Required',
        message,
        [{ text: 'OK' }]
      );
      return;
    }

    // User tapped cancel or dismissed the picker without choosing a photo.
    if (!asset) return;

    // ── Phase 2: upload the picked asset ────────────────────────────────
    if (!mountedRef.current) return;
    setUploading(true);

    try {
      const result = await uploadPickedImage(asset, uploadCategory);
      if (!mountedRef.current) return;
      onChange(result.imageUrl);
      setFeedback(
        result.storage === 'cloud'
          ? 'Image uploaded to secure cloud storage.'
          : 'Image saved locally on this device because cloud upload is unavailable right now.'
      );
    } catch (error) {
      if (!mountedRef.current) return;
      setIsError(true);
      setFeedback(error instanceof Error ? error.message : 'Image upload failed.');
    } finally {
      if (mountedRef.current) setUploading(false);
    }
  }

  function handleClear() {
    onChange('');
    setFeedback(optional ? 'Image removed. A default avatar will be used.' : 'Image cleared.');
    setIsError(false);
  }

  const hasImage = Boolean(value);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>
        {label}
        {optional ? <Text style={styles.optional}> Optional</Text> : null}
      </Text>

      <View style={[styles.previewCard, previewVariant === 'avatar' ? styles.previewAvatarCard : null]}>
        {hasImage ? (
          <Image
            source={{ uri: value }}
            style={[styles.previewImage, previewVariant === 'avatar' ? styles.previewAvatar : null]}
          />
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderTitle}>{placeholderTitle}</Text>
            <Text style={styles.placeholderText}>{placeholderText}</Text>
          </View>
        )}

        {uploading ? (
          <View style={styles.uploadingOverlay}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={styles.uploadingText}>Uploading image...</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.actionsRow}>
        <Button
          title="Choose Photo"
          variant="secondary"
          onPress={() => handlePick('library')}
          disabled={uploading}
          style={styles.actionButton}
        />
        <Button
          title="Use Camera"
          variant="ghost"
          onPress={() => handlePick('camera')}
          disabled={uploading}
          style={styles.actionButton}
        />
      </View>

      {allowClear && hasImage ? (
        <Button
          title="Remove Image"
          variant="ghost"
          fullWidth={false}
          onPress={handleClear}
          disabled={uploading}
          style={styles.clearButton}
        />
      ) : null}

      {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
      {feedback ? (
        <Text style={[styles.feedback, isError ? styles.feedbackError : styles.feedbackSuccess]}>
          {feedback}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: theme.spacing.md,
  },
  label: {
    marginBottom: 8,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '600',
  },
  optional: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    fontWeight: '500',
  },
  previewCard: {
    overflow: 'hidden',
    minHeight: 188,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    justifyContent: 'center',
  },
  previewAvatarCard: {
    minHeight: 148,
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
  },
  previewImage: {
    width: '100%',
    height: 186,
    resizeMode: 'cover',
  },
  previewAvatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
  },
  placeholder: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
  },
  placeholderTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  placeholderText: {
    marginTop: theme.spacing.xs,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
  },
  uploadingText: {
    color: theme.colors.primaryDark,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  actionButton: {
    flex: 1,
    minWidth: 148,
  },
  clearButton: {
    marginTop: theme.spacing.sm,
  },
  helper: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  feedback: {
    marginTop: 6,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  feedbackSuccess: {
    color: theme.colors.success,
  },
  feedbackError: {
    color: theme.colors.danger,
  },
});
