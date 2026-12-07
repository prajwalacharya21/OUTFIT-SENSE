import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductDetailsPage } from './ProductDetailsPage';

const mocks = vi.hoisted(() => ({
  fetchStorefrontProductDetail: vi.fn(),
}));

vi.mock('../services/storefrontService', async () => {
  const actual = await vi.importActual('../services/storefrontService');
  return {
    ...actual,
    fetchStorefrontProductDetail: mocks.fetchStorefrontProductDetail,
  };
});

function makeMultiColourProduct() {
  return {
    product: {
      id: 'prod-101',
      title: 'Champagne Gold Zari Silk Dress',
      slug: 'champagne-gold-zari-silk-dress',
      sku: 'OS-GOLD-01',
      hsn_code: '620449',
      category: { id: 'cat-1', name: 'Anarkalis', slug: 'anarkalis', parent_id: 'cat-ethnic' },
      fabric: { id: 'f-1', name: 'Chanderi Silk', description: 'Handloom textured silk.' },
      occasion: { id: 'o-1', name: 'Festive', slug: 'festive' },
      size_chart: null,
      mrp: 8000,
      selling_price: 7000,
      discount_price: 6000,
      description: 'Flowing Festive Chanderi silk garment with hand-finished seams.',
      fabric_details: 'Pure silk-cotton blend with soft mulmul inner lining.',
      care_instructions: 'Dry clean only.',
      is_new_arrival: true,
      is_bestseller: true,
      images: [
        {
          id: 'img-gold-front',
          colour_id: 'clr-gold',
          public_url: '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/1-front.jpg',
          alt_text: 'Champagne Gold front view',
          is_primary: true,
          display_order: 0,
        },
        {
          id: 'img-gold-side',
          colour_id: 'clr-gold',
          public_url: '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/2-side.jpg',
          alt_text: 'Champagne Gold side view',
          is_primary: false,
          display_order: 1,
        },
        {
          id: 'img-emerald-front',
          colour_id: 'clr-emerald',
          public_url: '/ai-catalog/emerald-breeze-pleated-maxi-dress/1-front.jpg',
          alt_text: 'Emerald front view',
          is_primary: false,
          display_order: 2,
        },
      ],
      variants: [
        {
          id: 'v1',
          sku: 'OS-GOLD-01-S',
          stock_quantity: 0,
          status: 'active',
          size: { id: 'sz-s', code: 'S', label: 'Small', display_order: 1 },
          colour: { id: 'clr-gold', name: 'Champagne Gold', hex_code: '#C5A46D' },
        },
        {
          id: 'v2',
          sku: 'OS-GOLD-01-M',
          stock_quantity: 5,
          status: 'active',
          size: { id: 'sz-m', code: 'M', label: 'Medium', display_order: 2 },
          colour: { id: 'clr-gold', name: 'Champagne Gold', hex_code: '#C5A46D' },
        },
        {
          id: 'v3',
          sku: 'OS-GOLD-01-L',
          stock_quantity: 4,
          status: 'active',
          size: { id: 'sz-l', code: 'L', label: 'Large', display_order: 3 },
          colour: { id: 'clr-emerald', name: 'Emerald', hex_code: '#2A5C45' },
        },
      ],
    },
    related: [
      {
        id: 'rel-1',
        title: 'Warm Ivory Maxi',
        selling_price: 3990,
        discount_price: 3490,
        images: [{ public_url: '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/1-front.jpg' }],
      },
      {
        id: 'rel-2',
        title: 'Emerald Maxi',
        selling_price: 4490,
        discount_price: null,
        images: [{ public_url: '/ai-catalog/emerald-breeze-pleated-maxi-dress/1-front.jpg' }],
      },
    ],
    source: 'supabase-live',
  };
}

describe('OUTFIT SENSE Dynamic ProductDetailsPage', () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    });
    window.scrollTo = vi.fn();
    mocks.fetchStorefrontProductDetail.mockResolvedValue(makeMultiColourProduct());
  });

  it('renders dynamic details, pricing discount, thumbnails, colour image switching, tabs, and You May Also Like', async () => {
    render(
      <MemoryRouter initialEntries={['/product/prod-101']}>
        <Routes>
          <Route path="/product/:id" element={<ProductDetailsPage />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Champagne Gold Zari Silk Dress' }),
      ).toBeInTheDocument();
    });

    // Badges & discount percentage (8000 -> 6000 = 25% OFF)
    expect(screen.getByText('New Arrival')).toBeInTheDocument();
    expect(screen.getByText('Bestseller')).toBeInTheDocument();
    expect(screen.getByText('25% OFF')).toBeInTheDocument();

    // Thumbnail switching updates main image
    fireEvent.click(screen.getByRole('button', { name: /View image 2: Champagne Gold side view/i }));
    expect(screen.getByTestId('pdp-main-image')).toHaveAttribute(
      'src',
      '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/2-side.jpg',
    );

    // Selecting Emerald colour switches gallery main image to Emerald photo
    fireEvent.click(screen.getByRole('button', { name: 'Select colour Emerald' }));
    expect(screen.getByTestId('pdp-main-image')).toHaveAttribute(
      'src',
      '/ai-catalog/emerald-breeze-pleated-maxi-dress/1-front.jpg',
    );

    // Add to Cart confirmation
    fireEvent.click(screen.getByRole('button', { name: /Add to Cart/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Added Champagne Gold Zari Silk Dress \(L • Emerald\)/i);

    // Open Size Guide modal
    fireEvent.click(screen.getByRole('button', { name: /Size Guide/i }));
    expect(screen.getByRole('dialog', { name: /OUTFIT SENSE Size Guide/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close Size Guide/i }));

    // Description tabs switch cleanly
    fireEvent.click(screen.getByRole('tab', { name: 'Materials & Fabric' }));
    expect(screen.getByText(/Pure silk-cotton blend/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Shipping & Returns' }));
    expect(screen.getByText(/Dispatched directly from our OUTFIT SENSE atelier in Udupi/i)).toBeInTheDocument();

    // Related products rendered
    expect(screen.getByRole('heading', { name: 'You May Also Like' })).toBeInTheDocument();
    expect(screen.getByText('Warm Ivory Maxi')).toBeInTheDocument();
    expect(screen.getByText('Emerald Maxi')).toBeInTheDocument();
  });
});
