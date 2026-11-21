import { Instagram, Mail, MessageCircle, Music2, FileText, Youtube } from 'lucide-react';
import { useData } from '../state/data';
import { Img, PageTitle, Skeleton } from '../components/ui';

function waLink(v: string) {
  if (/^https?:/.test(v)) return v;
  let n = v.replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  return `https://wa.me/${n}`;
}
function social(v: string, base: string) {
  if (!v) return '';
  if (/^https?:/.test(v)) return v;
  return base + v.replace(/^@/, '');
}

export default function About() {
  const { data } = useData();
  const a = data?.about || {};
  const socials = [
    { label: 'TikTok', icon: Music2, url: social(a.tiktok, 'https://www.tiktok.com/@') },
    { label: 'Instagram', icon: Instagram, url: social(a.instagram, 'https://www.instagram.com/') },
    { label: 'YouTube', icon: Youtube, url: social(a.youtube, 'https://www.youtube.com/@') },
  ].filter((s) => s.url);
  const contacts = [
    a.email && { label: 'Email', sub: a.email, icon: Mail, url: /^mailto:/.test(a.email) ? a.email : `mailto:${a.email}?subject=${encodeURIComponent('Kerja sama review hotel')}` },
    a.whatsapp && { label: 'WhatsApp', sub: a.whatsapp.replace(/^https?:\/\/(wa\.me\/)?/, ''), icon: MessageCircle, url: waLink(a.whatsapp) },
    a.rate_card_link && { label: 'Rate card', sub: 'Lihat paket kerja sama', icon: FileText, url: a.rate_card_link },
  ].filter(Boolean) as { label: string; sub: string; icon: typeof Mail; url: string }[];

  return (
    <div>
      <PageTitle title="Tentang & Kontak" back="/lainnya" />
      {!data ? (
        <Skeleton className="h-72" />
      ) : (
        <>
          <section className="overflow-hidden rounded-4xl bg-moss-gradient p-6 text-center text-cream-50 shadow-card">
            <Img src={a.foto_profil} alt="Foto profil" className="mx-auto h-24 w-24 rounded-full ring-4 ring-cream-100/30" />
            <h2 className="mt-4 font-display text-2xl">@lainwaktu.temulagi</h2>
            <p className="mx-auto mt-2 max-w-md whitespace-pre-line text-sm text-cream-100/85">
              {a.deskripsi_akun || 'Kreator yang mereview hotel-hotel di berbagai kota Indonesia — jujur, santai, dan detail.'}
            </p>
            {socials.length > 0 && (
              <div className="mt-5 flex justify-center gap-2">
                {socials.map((s) => (
                  <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-full bg-cream-100 px-3.5 py-2 text-xs font-semibold text-moss-800">
                    <s.icon className="h-4 w-4" /> {s.label}
                  </a>
                ))}
              </div>
            )}
          </section>

          <h2 className="h-section mb-3 mt-8">Kerja sama</h2>
          {contacts.length ? (
            <div className="space-y-2">
              {contacts.map((c) => (
                <a key={c.label} href={c.url} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-3 p-4 hover:bg-surface2">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brown/15 text-brown">
                    <c.icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-semibold">{c.label}</p>
                    <p className="text-xs text-muted">{c.sub}</p>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Kontak belum diisi di tab "Tentang".</p>
          )}
        </>
      )}
    </div>
  );
}
