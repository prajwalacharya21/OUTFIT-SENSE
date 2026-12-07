import { useState } from 'react';
import { Upload } from 'lucide-react';
import { validateImageFile } from '../../lib/validators';

export function ImageUploadField({
  label = 'Upload Image',
  currentUrl = '',
  disabled = false,
  onFileSelected,
  helperText = 'JPEG, PNG, WebP, or AVIF up to 5 MB (stored in Supabase Storage).',
}) {
  const [localError, setLocalError] = useState(null);

  function handleChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setLocalError(err);
      e.target.value = '';
      return;
    }
    setLocalError(null);
    onFileSelected(file);
    e.target.value = '';
  }

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--os-charcoal-700)]">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-4">
        {currentUrl && (
          <img
            src={currentUrl}
            alt={label}
            className="h-16 w-16 rounded-lg border border-[var(--os-sand-200)] object-cover"
          />
        )}
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-[var(--os-charcoal-900)] bg-[var(--os-ivory-50)] px-4 text-xs font-semibold hover:bg-[var(--os-beige-100)]">
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{currentUrl ? 'Replace Image' : 'Choose Image'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={disabled}
            onChange={handleChange}
            className="sr-only"
          />
        </label>
      </div>
      <p className="text-xs text-[var(--os-stone-600)]">{helperText}</p>
      {localError && <p className="text-xs font-semibold text-[var(--os-error)]">{localError}</p>}
    </div>
  );
}
