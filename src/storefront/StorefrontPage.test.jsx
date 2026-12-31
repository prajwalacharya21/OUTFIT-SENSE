import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildFallbackStorefrontData } from '../services/storefrontService';
import { StorefrontPage } from './StorefrontPage';

vi.mock('../services/storefrontService', async () => {
  const actual = await vi.importActual('../services/storefrontService');
  return {
    ...actual,
    fetchStorefrontCatalogue: vi.fn(async () => actual.buildFallbackStorefrontData()),
  };
});

describe('OUTFIT SENSE 3D Spatial Storefront & public SQL audit', () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    });
    Element.prototype.scrollIntoView = vi.fn();
    delete document.documentElement.dataset.theme;
  });

  it('audits storefront_public_read.sql to allow read-only anon SELECT only on active public data', () => {
    const sql = readFileSync(path.resolve(process.cwd(), 'storefront_public_read.sql'), 'utf8');
    expect(sql).toMatch(/GRANT SELECT ON public\.products\s+TO anon/);
    expect(sql).not.toMatch(/GRANT\s+(INSERT|UPDATE|DELETE|ALL)\b.*TO anon/i);
    expect(sql).toMatch(/status = 'active'/);
    expect(sql).not.toMatch(/public\.orders/i);
    expect(sql).not.toMatch(/public\.admin_profiles/i);
  });

  it('renders 3D hero, interactive carousel, 360° orbit modal, and shopping bag drawer cleanly', async () => {
    const fallback = buildFallbackStorefrontData();
    expect(fallback.products.length).toBe(58);

    render(
      <MemoryRouter>
        <StorefrontPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Curated Boutique Rack/i)).toBeInTheDocument();
    });

    // Hero Atelier Spotlight video-like spatial animation reel renders 7 dresses + hoodies, handles 3D parallax & switches scenes
    const reel = screen.getByRole('region', { name: /OUTFIT SENSE 3D spatial fashion reel/i });
    expect(reel).toBeInTheDocument();
    expect(screen.getByText('1/7')).toBeInTheDocument();
    fireEvent.pointerMove(reel, { clientX: 200, clientY: 160 });
    fireEvent.pointerLeave(reel);
    fireEvent.click(screen.getByRole('button', { name: /Next spotlight garment/i }));
    expect(screen.getByText('2/7')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Previous spotlight garment/i }));
    expect(screen.getByText('1/7')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Jump to 02 3D Rack/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Jump to 03 360° Spin/i }));
    fireEvent.click(screen.getByRole('button', { name: /Pause spotlight animation/i }));
    expect(screen.getByRole('button', { name: /Play spotlight animation/i })).toBeInTheDocument();

    // Dedicated Men's Section is rendered cleanly without Admin CTA clutter
    expect(screen.getByRole('heading', { name: /The Men’s Section/i })).toBeInTheDocument();
    expect(screen.getByText(/Heavyweight Combed & Supima Crewnecks/i)).toBeInTheDocument();
    expect(screen.queryByText(/Add Men’s Products in Admin/i)).not.toBeInTheDocument();

    // Category tab filter works
    const midiTab = screen.getByRole('tab', { name: 'Midi' });
    fireEvent.click(midiTab);
    expect(screen.getByText(/2 Pieces/i)).toBeInTheDocument();

    // Open 360° Orbit Viewer
    const orbitBtn = screen.getAllByRole('button', { name: /Open 360 degree view/i })[0];
    fireEvent.click(orbitBtn);
    const orbitDialog = screen.getByRole('dialog', { name: /360 degree interactive viewer/i });
    expect(orbitDialog).toBeInTheDocument();

    // Adjust 360° range slider
    const slider = screen.getByRole('slider', { name: /360 degree rotation angle/i });
    fireEvent.change(slider, { target: { value: '180' } });
    expect(screen.getByText(/Drag to rotate • 180°/i)).toBeInTheDocument();

    // Close 360° viewer
    fireEvent.click(screen.getByRole('button', { name: /Close 360 degree viewer/i }));
    expect(screen.queryByRole('dialog', { name: /360 degree interactive viewer/i })).not.toBeInTheDocument();

    // Add item to bag and inspect Bag Drawer
    fireEvent.click(screen.getByRole('button', { name: /Add to Bag/i }));
    fireEvent.click(screen.getByRole('button', { name: /Shopping bag/i }));

    const bagDialog = screen.getByRole('dialog', { name: /Shopping Bag/i });
    expect(bagDialog).toBeInTheDocument();
    expect(screen.getByText(/Your Bag \(1\)/i)).toBeInTheDocument();
  }, 30000);

  it('toggles between Day and Dark theme and persists preference to localStorage', async () => {
    render(
      <MemoryRouter>
        <StorefrontPage />
      </MemoryRouter>,
    );

    const toggleBtn = screen.getByRole('button', { name: /Switch to Dark theme/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.dataset.theme).toBe('day');

    fireEvent.click(toggleBtn);

    const dayBtn = screen.getByRole('button', { name: /Switch to Day theme/i });
    expect(dayBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('os_theme')).toBe('dark');

    fireEvent.click(dayBtn);

    expect(screen.getByRole('button', { name: /Switch to Dark theme/i })).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.dataset.theme).toBe('day');
    expect(window.localStorage.getItem('os_theme')).toBe('day');
  });

  it('allows users to give star ratings directly on the main storefront carousel', async () => {
    render(
      <MemoryRouter>
        <StorefrontPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Curated Boutique Rack/i)).toBeInTheDocument();
    });

    const fourStarBtn = screen.getAllByRole('button', { name: /4 stars/i })[0];
    fireEvent.click(fourStarBtn);

    expect(fourStarBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('4 (1)')).toBeInTheDocument();
  });
});
