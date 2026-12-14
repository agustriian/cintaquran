import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Page, PageHeader } from '../components/ui';

export default function Soon({ title, notFound }: { title: string; notFound?: boolean }) {
  return (
    <Page>
      <PageHeader title={title} back="/" />
      <div className="card p-8 text-center">
        <div className="flex justify-center">
          <Icon name={notFound ? 'question' : 'tasbih'} size={64} />
        </div>
        <p className="font-display text-xl font-bold mt-4">{notFound ? 'Halaman tidak ditemukan' : 'Segera hadir, insyaAllah'}</p>
        <p className="text-sm text-muted mt-1">{notFound ? 'Alamat yang kamu buka tidak ada.' : 'Fitur ini sedang disiapkan untuk versi berikutnya.'}</p>
        <Link to="/" className="btn-teal mt-5">
          Ke Beranda
        </Link>
      </div>
    </Page>
  );
}
