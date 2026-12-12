import {describe, expect, it} from 'vitest';
import BitmapAdapter from '../src/bitmap-adapter.ts';

// Test getResizedWidthHeight function of bitmap adapter class

describe('BitmapAdapter.getResizedWidthHeight', () => {
    it('zero', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(0, 0);
        expect(size.width).toBe(0);
        expect(size.height).toBe(0);
    });

    // Double (as if it is bitmap resolution 1)
    it('smallImg', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(50, 50);
        expect(size.width).toBe(100);
        expect(size.height).toBe(100);
    });

    // Double (as if it is bitmap resolution 1)
    it('stageSizeImage', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(480, 360);
        expect(size.width).toBe(960);
        expect(size.height).toBe(720);
    });

    // Don't resize
    it('mediumHeightImage', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(50, 700);
        expect(size.width).toBe(50);
        expect(size.height).toBe(700);
    });

    // Don't resize
    it('mediumWidthImage', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(700, 50);
        expect(size.width).toBe(700);
        expect(size.height).toBe(50);
    });

    // Don't resize
    it('mediumImage', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(700, 700);
        expect(size.width).toBe(700);
        expect(size.height).toBe(700);
    });

    // Don't resize
    it('doubleStageSizeImage', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(960, 720);
        expect(size.width).toBe(960);
        expect(size.height).toBe(720);
    });

    // Fit to stage width
    it('wideImage', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(1000, 50);
        expect(size.width).toBe(960);
        expect(size.height).toBe(960 / 1000 * 50);
    });

    // Fit to stage height
    it('tallImage', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(50, 1000);
        expect(size.height).toBe(720);
        expect(size.width).toBe(720 / 1000 * 50);
    });

    // Fit to stage height
    it('largeImageHeightConstraint', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(1000, 1000);
        expect(size.height).toBe(720);
        expect(size.width).toBe(720);
    });

    // Fit to stage width
    it('largeImageWidthConstraint', () => {
        const bitmapAdapter = new BitmapAdapter();
        const size = bitmapAdapter.getResizedWidthHeight(2000, 1000);
        expect(size.width).toBe(960);
        expect(size.height).toBe(960 / 2000 * 1000);
    });

    it('custom stage size', () => {
        const bitmapAdapter = new BitmapAdapter();
        bitmapAdapter.setStageSize(640, 360);
        const size = bitmapAdapter.getResizedWidthHeight(2000, 50);
        expect(size.width).toBe(1280);
        expect(size.height).toBe(1280 / 2000 * 50);
    });
});
