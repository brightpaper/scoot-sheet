import Alert from '@mui/material/Alert';
import { useData } from '../data/DataContext';
import { mkLabel } from '../lib/format';

/** Sale data not updated up to the month before the reference month -> statuses look worse than they are. */
export default function DataWarning() {
  const { model, refMonth } = useData();
  if (!model || model.maxMonth >= refMonth - 1) return null;
  const missing = [];
  for (let k = model.maxMonth + 1; k < refMonth; k++) missing.push(mkLabel(k));
  return (
    <Alert severity="warning" sx={{ mb: 2 }}>
      Sale data goes only up to <b>{mkLabel(model.maxMonth)}</b>. {missing.join(', ')} counts as NIL for every party, so
      statuses and gaps may look worse than they are. Update the CURRENT YEAR SALE sheet, or pick another month above.
    </Alert>
  );
}
