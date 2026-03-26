import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';
import { uploadImage } from './api';
import { ApiError } from './apiErrors';
import { UploadCategory } from '../types';

type PickSource = 'camera' | 'library';

type PickAndUploadOptions = {
  source: PickSource;
  category: UploadCategory;
  aspect?: [number, number];
};

export type PickAndUploadResult = {
  imageUrl: string;
  storage: 'cloud' | 'local';
};

async function ensurePermission(source: PickSource) {
  if (Platform.OS === 'web') {
    return;
  }

  // Check current permission status first — avoids an unnecessary dialog
  // when already granted, and catches the permanently-denied state early.
  const existing =
    source === 'camera'
      ? await ImagePicker.getCameraPermissionsAsync()
      : await ImagePicker.getMediaLibraryPermissionsAsync();

  if (existing.granted) {
    return; // already have access, nothing to do
  }

  // If the user permanently denied permission (tapped "Don't ask again"),
  // the OS will never show the dialog again — guide them to Settings instead.
  if (existing.canAskAgain === false) {
    throw new Error(
      source === 'camera'
        ? 'Camera access is blocked. Go to your device Settings → Apps → Bedriva → Permissions and enable Camera, then try again.'
        : 'Photo library access is blocked. Go to your device Settings → Apps → Bedriva → Permissions and enable Photos/Media, then try again.'
    );
  }

  // Ask the OS to show the permission dialog.
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    throw new Error(
      source === 'camera'
        ? 'Camera permission was not granted. Please allow camera access to take a photo.'
        : 'Photo library permission was not granted. Please allow photo access to choose an image.'
    );
  }
}

function buildImagePickerOptions(aspect?: [number, number]): ImagePicker.ImagePickerOptions {
  return {
    allowsEditing: true,
    aspect,
    mediaTypes: ['images'],
    quality: 0.7,
  };
}

function canFallbackToLocalImage(error: unknown) {
  return (
    error instanceof ApiError &&
    error.path === '/uploads/image' &&
    (error.code === 'notFound' || error.code === 'server' || error.code === 'network')
  );
}

/**
 * Checks permission and launches the camera or photo library.
 * Returns the picked asset, or null if the user cancelled.
 * Throws an Error (with a user-readable message) if permission is denied.
 */
export async function pickImage(
  source: PickSource,
  aspect?: [number, number]
): Promise<ImagePickerAsset | null> {
  await ensurePermission(source);

  const options = buildImagePickerOptions(aspect);
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || !result.assets?.length) {
    return null;
  }

  const asset = result.assets[0];

  if (asset.type && asset.type !== 'image') {
    throw new Error('Please select an image file.');
  }

  return asset;
}

/**
 * Uploads a picked asset to cloud storage.
 * Falls back to the local device URI when the cloud upload endpoint is
 * unreachable, returns a 5xx error, or returns 404.
 */
export async function uploadPickedImage(
  asset: ImagePickerAsset,
  category: UploadCategory
): Promise<PickAndUploadResult> {
  try {
    const uploaded = await uploadImage(asset, category);
    return {
      imageUrl: uploaded.imageUrl,
      storage: 'cloud',
    } satisfies PickAndUploadResult;
  } catch (error) {
    if (canFallbackToLocalImage(error)) {
      return {
        imageUrl: asset.uri,
        storage: 'local',
      } satisfies PickAndUploadResult;
    }

    throw error;
  }
}

/**
 * Convenience wrapper: pick an image then upload it in one call.
 * Returns null if the user cancelled without selecting an image.
 */
export async function pickAndUploadImage({
  source,
  category,
  aspect,
}: PickAndUploadOptions): Promise<PickAndUploadResult | null> {
  const asset = await pickImage(source, aspect);
  if (!asset) return null;
  return uploadPickedImage(asset, category);
}
