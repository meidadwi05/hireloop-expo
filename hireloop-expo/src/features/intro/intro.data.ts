import {INTRO_ASSETS} from './intro.assets';
import type {IntroSlide} from './intro.types';

export const INTRO_SLIDES: IntroSlide[] = [
  {
    id: 'discover',
    image: INTRO_ASSETS.discover,
    theme: 'light',
    titleVariant: 'gradient',
    title: 'Lamar kerja lebih\ncepat & tepat sasaran',
    body: 'Cari lowongan dari berbagai\nperusahaan terpercaya sesuai\ndengan minat dan keahlian.',
  },
  {
    id: 'tracking',
    image: INTRO_ASSETS.tracking,
    theme: 'dark',
    titleScale: 0.84,
    titleVariant: 'solid',
    title: 'Pantau Proses Lamaran\nSecara Real-Time',
    body: 'Dapatkan update setiap tahap seleksi\nlamaran pekerjaan langsung di genggaman.',
  },
  {
    id: 'multi-apply',
    image: INTRO_ASSETS.multiApply,
    theme: 'light',
    titleVariant: 'gradient',
    title: 'Lamar ke Banyak\nPerusahaan Sekaligus',
    body: 'Cari lowongan dari berbagai\nperusahaan terpercaya sesuai\ndengan minat dan keahlian.',
  },
  {
    id: 'recommendation',
    image: INTRO_ASSETS.recommendation,
    theme: 'dark',
    titleVariant: 'solid',
    title: 'Temukan Pekerjaan\nyang Tepat',
    body: 'Sistem kami akan merekomendasikan\npekerjaan terbaik berdasarkan profil\ndan aktivitasmu.',
  },
];
