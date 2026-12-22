// The moods of the mascot used here (copied from Landing Page v2/src/assets/mascottes).
import attentive from '@/assets/mascottes/attentive.webp';
import confiante from '@/assets/mascottes/confiante.webp';
import desaccord from '@/assets/mascottes/desaccord.webp';
import enAttente from '@/assets/mascottes/en-attente.webp';
import guide from '@/assets/mascottes/guide.webp';
import preoccupee from '@/assets/mascottes/preoccupee.webp';
import reamenagee from '@/assets/mascottes/reamenagee.webp';
import relanceDouce from '@/assets/mascottes/relance-douce.webp';

export const MASCOTS = {
  attentive: { src: attentive, width: 778, height: 900 },
  confiante: { src: confiante, width: 900, height: 869 },
  desaccord: { src: desaccord, width: 900, height: 586 },
  'en-attente': { src: enAttente, width: 900, height: 892 },
  guide: { src: guide, width: 900, height: 729 },
  preoccupee: { src: preoccupee, width: 616, height: 900 },
  reamenagee: { src: reamenagee, width: 686, height: 900 },
  'relance-douce': { src: relanceDouce, width: 873, height: 900 },
} as const;

export type MascotName = keyof typeof MASCOTS;
