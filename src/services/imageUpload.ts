import * as ImagePicker from 'expo-image-picker';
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

  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    throw new Error(
      source === 'camera'
        ? 'Camera permission is required to take a photo.'
        : 'Photo library permission is required to choose an image.'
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

export async function pickAndUploadImage({
  source,
  category,
  aspect,
}: PickAndUploadOptions) {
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
