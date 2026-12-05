import { describe, expect, it } from 'vitest';
import {
  checkCharacterContract,
  missingClips,
  pairClipName,
  REQUIRED_BONES,
  SOCKETS,
  socketNodeName,
  visibleVariant,
  type ModelInfo,
} from '@/three/contract';
import { isLowEnd, pickRenderMode, type DeviceSignals } from '@/three/device';

const midRange: DeviceSignals = { reducedMotion: false, webgl2: true, deviceMemory: 4, cores: 8 };

describe('pickRenderMode', () => {
  it('HP kelas menengah dapet 3D', () => {
    expect(pickRenderMode(midRange, { hasVideo: true })).toBe('canvas');
  });

  it('prefers-reduced-motion → pose diam, walau ada video (docs/moments.md)', () => {
    expect(pickRenderMode({ ...midRange, reducedMotion: true }, { hasVideo: true })).toBe('still');
  });

  it('Save-Data → pose diam', () => {
    expect(pickRenderMode({ ...midRange, saveData: true }, { hasVideo: true })).toBe('still');
  });

  it('HP lemah → video kalau ada, kalau nggak pose diam', () => {
    const weak = { ...midRange, deviceMemory: 2 };
    expect(pickRenderMode(weak, { hasVideo: true })).toBe('video');
    expect(pickRenderMode(weak, { hasVideo: false })).toBe('still');
  });

  it('tanpa WebGL2 → video', () => {
    expect(pickRenderMode({ ...midRange, webgl2: false }, { hasVideo: true })).toBe('video');
  });

  it('sinyal yang nggak dikirim browser (Safari) nggak dianggap lemah', () => {
    expect(isLowEnd({})).toBe(false);
    expect(isLowEnd({ cores: 2 })).toBe(true);
    expect(isLowEnd({ deviceMemory: 4, cores: 4 })).toBe(false);
  });
});

describe('visibleVariant', () => {
  const names = ['Body', 'hair_bob', 'hair_default', 'hair_curly', 'outfit_hoodie', 'outfit_cardigan'];

  it('pilih varian yang diminta', () => {
    expect(visibleVariant(names, 'hair', 'curly')).toBe('hair_curly');
  });

  it('id nggak dikenal → default', () => {
    expect(visibleVariant(names, 'hair', 'mohawk')).toBe('hair_default');
    expect(visibleVariant(names, 'hair')).toBe('hair_default');
  });

  it('tanpa _default → varian pertama urut abjad (stabil)', () => {
    expect(visibleVariant(names, 'outfit')).toBe('outfit_cardigan');
  });

  it('model tanpa varian → undefined (semua mesh tetap tampil)', () => {
    expect(visibleVariant(['Body'], 'hair', 'bob')).toBeUndefined();
  });
});

describe('checkCharacterContract', () => {
  const good: ModelInfo = {
    triangles: 7200,
    meshNames: ['Body', 'hair_default', 'outfit_default'],
    materialNames: ['Mat_Skin', 'Mat_Outfit_Main'],
    nodeNames: [...REQUIRED_BONES.map((b) => b.replace('mixamorig', 'mixamorig:')), ...SOCKETS.map(socketNodeName)],
    jointNames: REQUIRED_BONES.map((b) => b.replace('mixamorig', 'mixamorig:')),
    animationNames: [],
  };

  it('model sesuai kontrak lolos tanpa catatan', () => {
    expect(checkCharacterContract(good)).toEqual([]);
  });

  it('rig nggak lengkap = error', () => {
    const issues = checkCharacterContract({ ...good, jointNames: ['mixamorig:Hips'] });
    expect(issues.some((i) => i.level === 'error' && i.message.includes('mixamorigHead'))).toBe(true);
  });

  it('lewat anggaran = warn, lewat batas keras = error', () => {
    expect(checkCharacterContract({ ...good, triangles: 9000 })).toEqual([
      expect.objectContaining({ level: 'warn' }),
    ]);
    expect(checkCharacterContract({ ...good, triangles: 40000 })[0]?.level).toBe('error');
  });

  it('tanpa soket, varian, atau material outfit = warn', () => {
    const issues = checkCharacterContract({
      ...good,
      meshNames: ['Body'],
      materialNames: ['Mat_Skin'],
      nodeNames: good.jointNames,
    });
    expect(issues.every((i) => i.level === 'warn')).toBe(true);
    expect(issues).toHaveLength(4);
  });
});

describe('klip', () => {
  it('klip berpasangan pakai akhiran __a / __b', () => {
    expect(pairClipName('hug', 'a')).toBe('hug__a');
  });

  it('missingClips nyebut semua klip v1 yang belum ada', () => {
    const missing = missingClips(['idle', 'hug__a', 'hug__b']);
    expect(missing).not.toContain('hug__a');
    expect(missing).toContain('cheek-kiss__b');
    expect(missing).toContain('walk');
  });
});
