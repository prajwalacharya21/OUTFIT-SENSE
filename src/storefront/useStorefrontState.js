import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  removeSupabaseCartItem,
  syncLocalCartToSupabase,
  upsertSupabaseCartItem,
} from '../services/checkoutService';

const WISHLIST_KEY = 'os_wishlist';
const BAG_KEY = 'os_bag';
const SAVED_FOR_LATER_KEY = 'os_saved_for_later';
const BUY_NOW_KEY = 'os_buy_now_item';
const SYNC_EVENT = 'outfit-sense-storefront-sync';

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { key } }));
  } catch {
    // Ignore storage quota errors
  }
}

export function getBuyNowItem() {
  try {
    const raw = window.sessionStorage.getItem(BUY_NOW_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setBuyNowItem(item) {
  try {
    window.sessionStorage.setItem(BUY_NOW_KEY, JSON.stringify(item));
  } catch {
    // Ignore storage errors
  }
}

export function clearBuyNowItem() {
  try {
    window.sessionStorage.removeItem(BUY_NOW_KEY);
  } catch {
    // Ignore storage errors
  }
}

function itemMatches(item, productId, sizeCode, colourName) {
  if (item.productId !== productId || item.sizeCode !== sizeCode) return false;
  if (colourName === undefined) return true;
  return (item.colourName || '') === (colourName || '');
}

export function useStorefrontState() {
  const [wishlistIds, setWishlistIds] = useState(() => readJson(WISHLIST_KEY, []));
  const [bagItems, setBagItems] = useState(() => readJson(BAG_KEY, []));
  const [savedForLaterItems, setSavedForLaterItems] = useState(() =>
    readJson(SAVED_FOR_LATER_KEY, []),
  );

  useEffect(() => {
    function handleSync() {
      setWishlistIds(readJson(WISHLIST_KEY, []));
      setBagItems(readJson(BAG_KEY, []));
      setSavedForLaterItems(readJson(SAVED_FOR_LATER_KEY, []));
    }
    window.addEventListener(SYNC_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  // Automatically merge & pull persisted Supabase cart on customer sign-in
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    let active = true;

    async function syncIfSignedIn() {
      const { data } = await supabase.auth.getSession();
      if (!data?.session?.user || !active) return;
      const merged = await syncLocalCartToSupabase({
        bagItems: readJson(BAG_KEY, []),
        savedForLaterItems: readJson(SAVED_FOR_LATER_KEY, []),
      });
      if (merged && active) {
        if (merged.bagItems?.length) {
          writeJson(BAG_KEY, merged.bagItems);
          setBagItems(merged.bagItems);
        }
        if (merged.savedForLaterItems?.length) {
          writeJson(SAVED_FOR_LATER_KEY, merged.savedForLaterItems);
          setSavedForLaterItems(merged.savedForLaterItems);
        }
      }
    }

    syncIfSignedIn();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') {
        syncIfSignedIn();
      }
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const toggleWishlist = useCallback((productId) => {
    const current = readJson(WISHLIST_KEY, []);
    const next = current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [...current, productId];
    setWishlistIds(next);
    writeJson(WISHLIST_KEY, next);
  }, []);

  const addToBag = useCallback((product, sizeCode, opts = {}) => {
    if (!product?.id) return;
    const chosenSize = sizeCode || 'Standard';
    const colourName = opts.colourName || '';
    const quantityToAdd = Math.max(1, Number(opts.quantity || 1));

    const matchedVariant = (product.variants || []).find(
      (v) =>
        (v.size?.code || v.size_code || 'Standard') === chosenSize &&
        (!colourName || (v.colour?.name || v.colour_name || '') === colourName),
    );

    const primaryImage =
      opts.imageUrl ||
      [...(product.images || [])].sort(
        (a, b) =>
          Number(b.is_primary) - Number(a.is_primary) ||
          (a.display_order || 0) - (b.display_order || 0),
      )[0]?.public_url ||
      '';

    const unitPrice = Number(
      opts.unitPrice ??
        matchedVariant?.discount_price ??
        matchedVariant?.selling_price ??
        product.discount_price ??
        product.selling_price ??
        0,
    );
    const mrp = Number(opts.mrp ?? matchedVariant?.mrp ?? product.mrp ?? unitPrice);
    const variantId = opts.variantId || matchedVariant?.id || null;
    const stockQuantity = opts.stockQuantity ?? matchedVariant?.stock_quantity ?? null;

    const current = readJson(BAG_KEY, []);
    const idx = current.findIndex((i) =>
      itemMatches(i, product.id, chosenSize, colourName),
    );

    let nextItem;
    let next;
    if (idx >= 0) {
      const mergedQty = Number(current[idx].quantity || 1) + quantityToAdd;
      const cappedQty =
        stockQuantity != null && stockQuantity > 0
          ? Math.min(mergedQty, Number(stockQuantity))
          : mergedQty;
      nextItem = {
        ...current[idx],
        variantId: variantId || current[idx].variantId || null,
        unitPrice,
        mrp,
        imageUrl: primaryImage || current[idx].imageUrl,
        stockQuantity,
        quantity: cappedQty,
      };
      next = current.map((i, k) => (k === idx ? nextItem : i));
    } else {
      const cappedQty =
        stockQuantity != null && stockQuantity > 0
          ? Math.min(quantityToAdd, Number(stockQuantity))
          : quantityToAdd;
      nextItem = {
        productId: product.id,
        variantId,
        slug: product.slug || product.id,
        title: product.title,
        sizeCode: chosenSize,
        colourName,
        unitPrice,
        mrp,
        imageUrl: primaryImage,
        stockQuantity,
        quantity: cappedQty,
      };
      next = [...current, nextItem];
    }

    setBagItems(next);
    writeJson(BAG_KEY, next);
    upsertSupabaseCartItem(nextItem, false);
  }, []);

  const updateBagQuantity = useCallback((productId, sizeCode, delta, colourName) => {
    const current = readJson(BAG_KEY, []);
    let updatedItem = null;
    const targetItem = current.find((i) =>
      itemMatches(i, productId, sizeCode, colourName),
    );

    const next = current
      .map((i) => {
        if (!itemMatches(i, productId, sizeCode, colourName)) return i;
        const rawQty = Number(i.quantity || 1) + delta;
        const maxStock = i.stockQuantity != null && i.stockQuantity > 0 ? Number(i.stockQuantity) : null;
        const nextQty = maxStock ? Math.min(rawQty, maxStock) : rawQty;
        updatedItem = { ...i, quantity: nextQty };
        return updatedItem;
      })
      .filter((i) => i.quantity > 0);

    setBagItems(next);
    writeJson(BAG_KEY, next);

    if (updatedItem && updatedItem.quantity > 0) {
      upsertSupabaseCartItem(updatedItem, false);
    } else if (targetItem) {
      removeSupabaseCartItem(targetItem.productId, targetItem.sizeCode, targetItem.colourName);
    }
  }, []);

  const setBagItemQuantity = useCallback((productId, sizeCode, quantity, colourName) => {
    const numQty = Math.max(0, Math.floor(Number(quantity || 0)));
    const current = readJson(BAG_KEY, []);
    const targetItem = current.find((i) =>
      itemMatches(i, productId, sizeCode, colourName),
    );
    let updatedItem = null;

    const next = current
      .map((i) => {
        if (!itemMatches(i, productId, sizeCode, colourName)) return i;
        const maxStock = i.stockQuantity != null && i.stockQuantity > 0 ? Number(i.stockQuantity) : null;
        const capped = maxStock ? Math.min(numQty, maxStock) : numQty;
        updatedItem = { ...i, quantity: capped };
        return updatedItem;
      })
      .filter((i) => i.quantity > 0);

    setBagItems(next);
    writeJson(BAG_KEY, next);

    if (updatedItem && updatedItem.quantity > 0) {
      upsertSupabaseCartItem(updatedItem, false);
    } else if (targetItem) {
      removeSupabaseCartItem(targetItem.productId, targetItem.sizeCode, targetItem.colourName);
    }
  }, []);

  const removeBagItem = useCallback((productId, sizeCode, colourName) => {
    const current = readJson(BAG_KEY, []);
    const targetItem = current.find((i) =>
      itemMatches(i, productId, sizeCode, colourName),
    );
    const next = current.filter(
      (i) => !itemMatches(i, productId, sizeCode, colourName),
    );
    setBagItems(next);
    writeJson(BAG_KEY, next);
    if (targetItem) {
      removeSupabaseCartItem(targetItem.productId, targetItem.sizeCode, targetItem.colourName);
    }
  }, []);

  const saveForLater = useCallback((productId, sizeCode, colourName) => {
    const currentBag = readJson(BAG_KEY, []);
    const target = currentBag.find((i) =>
      itemMatches(i, productId, sizeCode, colourName),
    );
    if (!target) return;

    const nextBag = currentBag.filter(
      (i) => !itemMatches(i, productId, sizeCode, colourName),
    );
    const currentSaved = readJson(SAVED_FOR_LATER_KEY, []);
    const existsIdx = currentSaved.findIndex((i) =>
      itemMatches(i, target.productId, target.sizeCode, target.colourName),
    );
    const nextSaved =
      existsIdx >= 0
        ? currentSaved.map((i, k) => (k === existsIdx ? target : i))
        : [target, ...currentSaved];

    setBagItems(nextBag);
    setSavedForLaterItems(nextSaved);
    writeJson(BAG_KEY, nextBag);
    writeJson(SAVED_FOR_LATER_KEY, nextSaved);
    upsertSupabaseCartItem(target, true);
  }, []);

  const moveToCart = useCallback((productId, sizeCode, colourName) => {
    const currentSaved = readJson(SAVED_FOR_LATER_KEY, []);
    const target = currentSaved.find((i) =>
      itemMatches(i, productId, sizeCode, colourName),
    );
    if (!target) return;

    const nextSaved = currentSaved.filter(
      (i) => !itemMatches(i, productId, sizeCode, colourName),
    );
    const currentBag = readJson(BAG_KEY, []);
    const existsIdx = currentBag.findIndex((i) =>
      itemMatches(i, target.productId, target.sizeCode, target.colourName),
    );
    const nextBag =
      existsIdx >= 0
        ? currentBag.map((i, k) =>
            k === existsIdx ? { ...i, quantity: Number(i.quantity || 1) + Number(target.quantity || 1) } : i,
          )
        : [...currentBag, target];

    setSavedForLaterItems(nextSaved);
    setBagItems(nextBag);
    writeJson(SAVED_FOR_LATER_KEY, nextSaved);
    writeJson(BAG_KEY, nextBag);
    upsertSupabaseCartItem(target, false);
  }, []);

  const removeSavedForLaterItem = useCallback((productId, sizeCode, colourName) => {
    const currentSaved = readJson(SAVED_FOR_LATER_KEY, []);
    const target = currentSaved.find((i) =>
      itemMatches(i, productId, sizeCode, colourName),
    );
    const nextSaved = currentSaved.filter(
      (i) => !itemMatches(i, productId, sizeCode, colourName),
    );
    setSavedForLaterItems(nextSaved);
    writeJson(SAVED_FOR_LATER_KEY, nextSaved);
    if (target) {
      removeSupabaseCartItem(target.productId, target.sizeCode, target.colourName);
    }
  }, []);

  const clearCart = useCallback(() => {
    setBagItems([]);
    writeJson(BAG_KEY, []);
  }, []);

  const totalBagUnits = bagItems.reduce((sum, i) => sum + Number(i.quantity || 1), 0);

  return {
    wishlistIds,
    bagItems,
    savedForLaterItems,
    totalBagUnits,
    toggleWishlist,
    addToBag,
    updateBagQuantity,
    setBagItemQuantity,
    removeBagItem,
    saveForLater,
    moveToCart,
    removeSavedForLaterItem,
    clearCart,
  };
}
