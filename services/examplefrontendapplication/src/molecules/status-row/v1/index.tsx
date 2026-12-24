import { Rfa } from '@protopipe/frontend-runtime/react';

export default function StatusRow({ data }: { data: { label: string; value: string | number } }) {
  return (
    <div className="status-row">
      <span>{data.label}</span>
      <Rfa id="atoms/status-value/v1" data={data} />
    </div>
  );
}
