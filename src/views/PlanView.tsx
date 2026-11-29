import { select, useApp } from '../store';
import { useLayout } from '../ui/CabinetEditor';
import { PlanDrawing } from './drawings';

export default function PlanView() {
  const p = useApp((s) => s.project);
  const sel = useApp((s) => s.sel);
  const layout = useLayout();
  return (
    <div className="view2d">
      <div className="drw-fit">
        <div className="drw-wrap plan">
          <PlanDrawing p={p} layout={layout} selectedId={sel?.id}
            onPick={(wall, row, id) => select(sel?.id === id ? null : { wall, row, id })} />
        </div>
      </div>
      <p className="mute small view2d-note">קו מקווקו: ארונות עליונים. איקס: ארון גבוה. כתום: מילוי. המידות בס״מ.</p>
    </div>
  );
}
