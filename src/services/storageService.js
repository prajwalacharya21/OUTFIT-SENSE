import { requireSupabase } from '../lib/supabase';
import { validateImageFile } from '../lib/validators';

export async function uploadStorageImage({ bucket, folder, file, replacePath = null }) {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const supabase = requireSupabase();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
  const safeExt = ext.replace(/[^a-z0-9]/g, '') || 'webp';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${safeExt}`;
  const storagePath = folder ? `${folder}/${fileName}` : fileName;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(storagePath, file, { cacheControl: '3600', upsert: false, contentType: file.type });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  if (replacePath) {
    await supabase.storage.from(bucket).remove([replacePath]);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return {
    storageBucket: bucket,
    storagePath,
    publicUrl: data.publicUrl,
  };
}

export async function removeStorageImage(bucket, storagePath) {
  if (!storagePath) return;
  const supabase = requireSupabase();
  const { error } = await supabase.storage.from(bucket).remove([storagePath]);
  if (error) {
    throw new Error(`Could not delete image from storage: ${error.message}`);
  }
}
