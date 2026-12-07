import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProductImagesSection } from './ProductImagesSection';

describe('ProductImagesSection', () => {
  it('validates dropped file types and queues valid JPG/PNG/WEBP files on Add Product', () => {
    const onQueueFiles = vi.fn();

    render(
      <ProductImagesSection
        isNew
        canWrite
        productTitle="Anarkali Dress"
        queuedImages={[]}
        onQueueFiles={onQueueFiles}
      />,
    );

    const dropText = screen.getByText(/Drag and drop dress photos here/i);
    const dropZone = dropText.closest('div');
    const validFile = new File(['img'], 'dress-front.jpg', { type: 'image/jpeg' });
    const badFile = new File(['pdf'], 'spec.pdf', { type: 'application/pdf' });

    fireEvent.drop(dropZone, {
      dataTransfer: { files: [validFile, badFile] },
    });

    expect(onQueueFiles).toHaveBeenCalledTimes(1);
    expect(onQueueFiles).toHaveBeenCalledWith([validFile]);
    expect(screen.getByRole('alert')).toHaveTextContent(/spec\.pdf/i);
  });

  it('displays queued image previews, primary badge, reorder buttons, and upload progress', () => {
    const onSetQueuedPrimary = vi.fn();
    const onReorderQueued = vi.fn();

    render(
      <ProductImagesSection
        isNew
        canWrite
        productTitle="Silk Gown"
        queuedImages={[
          {
            tempId: 't1',
            previewUrl: 'blob:front',
            alt_text: 'Front view',
            is_primary: true,
          },
          {
            tempId: 't2',
            previewUrl: 'blob:back',
            alt_text: 'Back view',
            is_primary: false,
          },
        ]}
        onSetQueuedPrimary={onSetQueuedPrimary}
        onReorderQueued={onReorderQueued}
        onUpdateQueuedAlt={vi.fn()}
        onRemoveQueued={vi.fn()}
        onReplaceQueued={vi.fn()}
        uploadProgress={{ current: 1, total: 2, fileName: 'front.jpg' }}
      />,
    );

    expect(screen.getByText(/Uploading 1 of 2: front\.jpg/i)).toBeInTheDocument();
    expect(screen.getByText('Primary')).toBeInTheDocument();
    expect(screen.getByAltText('Front view')).toHaveAttribute('src', 'blob:front');
    expect(screen.getByAltText('Back view')).toHaveAttribute('src', 'blob:back');
  });

  it('opens the AI Studio Gallery filtered to the selected category and can show all ready categories', () => {
    render(
      <ProductImagesSection
        isNew
        canWrite
        productTitle="Tiered Maxi"
        selectedCategory={{ id: 'c1', name: 'Maxi', slug: 'maxi' }}
        queuedImages={[]}
        onQueueFiles={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Browse AI Studio Gallery/i }));
    expect(screen.getByText(/Filtered to category: Maxi/i)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Use Image' }).length).toBe(5);

    fireEvent.click(screen.getByRole('button', { name: /Show All Ready Subcategories/i }));
    expect(screen.getAllByRole('button', { name: 'Use Image' }).length).toBe(66);
  });
});
