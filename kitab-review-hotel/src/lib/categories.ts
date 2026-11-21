import {
  Wallet, Crown, BadgeCheck, Sofa, Heart, User, Gem, Baby, Users, Home, Camera, Moon, MapPin, Bus,
  UtensilsCrossed, Landmark, Mountain, Coffee, BedSingle, Waves, Tag, type LucideIcon,
} from 'lucide-react';
import { norm } from './text';

export interface CategoryInfo {
  name: string;
  icon: LucideIcon;
  desc: string;
}

// Daftar kategori tetap. Kategori baru di spreadsheet tetap tampil dengan ikon default (Tag).
export const CATEGORIES: CategoryInfo[] = [
  { name: 'Budget', icon: Wallet, desc: 'Harga ramah kantong tanpa mengorbankan kenyamanan dasar.' },
  { name: 'Mewah', icon: Crown, desc: 'Fasilitas dan pelayanan kelas atas untuk pengalaman istimewa.' },
  { name: 'Worth it (harga-fasilitas)', icon: BadgeCheck, desc: 'Fasilitas yang didapat sepadan, bahkan lebih, dari harganya.' },
  { name: 'Staycation', icon: Sofa, desc: 'Enak buat leha-leha seharian tanpa harus ke mana-mana.' },
  { name: 'Honeymoon', icon: Heart, desc: 'Suasana romantis, cocok untuk pasangan.' },
  { name: 'Solo Traveler Friendly', icon: User, desc: 'Aman, praktis, dan nyaman untuk jalan sendiri.' },
  { name: 'Hidden Gem', icon: Gem, desc: 'Belum banyak yang tahu, tapi kualitasnya juara.' },
  { name: 'Ramah Anak', icon: Baby, desc: 'Ada fasilitas atau area yang aman dan seru untuk anak.' },
  { name: 'Ramah Keluarga', icon: Users, desc: 'Kamar dan fasilitas pas untuk liburan bareng keluarga.' },
  { name: 'Villa', icon: Home, desc: 'Bangunan terpisah dengan ruang lebih luas dan privat.' },
  { name: 'Estetik', icon: Camera, desc: 'Desainnya cantik dan fotogenik di setiap sudut.' },
  { name: 'Tenang & Private', icon: Moon, desc: 'Jauh dari keramaian, cocok untuk istirahat total.' },
  { name: 'Lokasi Strategis', icon: MapPin, desc: 'Dekat pusat kota dan mudah ke mana-mana.' },
  { name: 'Deket Transum', icon: Bus, desc: 'Dekat stasiun, halte, atau akses transportasi umum.' },
  { name: 'Deket Kuliner', icon: UtensilsCrossed, desc: 'Banyak pilihan makanan enak di sekitarnya.' },
  { name: 'Deket Tempat Wisata', icon: Landmark, desc: 'Tinggal jalan sebentar ke tempat wisata populer.' },
  { name: 'View Bagus', icon: Mountain, desc: 'Pemandangan dari kamar atau area hotel memanjakan mata.' },
  { name: 'Sarapan Enak', icon: Coffee, desc: 'Menu sarapannya enak dan layak ditunggu.' },
  { name: "Ala Kost'an", icon: BedSingle, desc: 'Simpel dan fungsional, seperti kamar kos yang nyaman.' },
  { name: 'Free Access Kolam Renang', icon: Waves, desc: 'Tamu bisa berenang gratis tanpa biaya tambahan.' },
];

const BY_KEY = new Map(CATEGORIES.map((c) => [norm(c.name), c]));

export function categoryInfo(name: string): CategoryInfo {
  return BY_KEY.get(norm(name)) || { name, icon: Tag, desc: 'Kategori tambahan dari kreator.' };
}
