import { useState } from 'react';
import p from './pages.module.css';
import BarChart from '@/components/charts/BarChart';
import RowChart from '@/components/charts/RowChart';
import { Card, ErrorState, Figures, PageHeader, Segmented, SkeletonRows } from '@/components/ui/Kit';
import { formatMoney, formatMonth, formatMonthLong } from '@/lib/format';
import { wholePercent } from '@/lib/trend';
import { useAsync, useTitle } from '@/lib/useAsync';
import { getStatistics } from '@/services/api';

export default function Statistics() {
  useTitle('Statistiques');
  const [days, setDays] = useState<'30' | '90' | '0'>('90');
  const { data, error, reload } = useAsync(() => getStatistics(Number(days)), [days]);
  if (error) return <ErrorState onRetry={reload} />;

  return (
    <>
      <PageHeader
        title="Statistiques"
        lead="Comment les proches utilisent tillit, de l’invitation au dernier remboursement."
        actions={
          <Segmented
            label="Période"
            value={days}
            onChange={setDays}
            options={[
              { value: '30', label: '30 jours' },
              { value: '90', label: '90 jours' },
              { value: '0', label: 'Depuis le début' },
            ]}
          />
        }
      />
      {!data ? (
        <SkeletonRows rows={12} />
      ) : (
        <div className={p.page}>
          <Figures
            items={[
              { label: 'Montant moyen', value: formatMoney(data.figures.average), detail: 'Par prêt proposé' },
              { label: 'Remboursés à temps', value: wholePercent(data.figures.onTime), detail: 'Confirmés au plus tard 2 jours après la date' },
              { label: 'Délai pour accepter', value: `${Math.round(data.figures.answerHours)} h`, detail: 'En moyenne' },
              { label: 'Échéances par prêt', value: data.figures.schedule.toLocaleString('fr-FR', { maximumFractionDigits: 1 }), detail: 'En moyenne' },
            ]}
          />
          <div className={p.even}>
            <Card title="Du prêt proposé au prêt remboursé" hint="Les prêts récents n’ont pas eu le temps d’arriver au bout">
              <RowChart data={data.funnel} steps />
            </Card>
            <Card title="Des invitations aux comptes" hint="Quand un prêt est envoyé à un proche qui n’a pas l’application">
              <RowChart data={data.invitations} steps />
            </Card>
          </div>
          <Card title="Montants remboursés" hint="Confirmés chaque mois, sur les 12 derniers mois, quelle que soit la période choisie">
            <BarChart
              caption="Montants remboursés par mois"
              data={data.repaid.map((m) => {
                const d = new Date(m.month);
                return { key: m.month, label: formatMonth(d), value: m.amount, detail: formatMonthLong(d) };
              })}
              format={formatMoney}
            />
          </Card>
          <div className={p.even}>
            <Card title="Combien on se prête" hint="Prêts proposés, par montant">
              <RowChart data={data.bands} />
            </Card>
            <Card title="Pourquoi on se prête" hint="Les 6 raisons les plus fréquentes">
              <RowChart data={data.purposes} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
