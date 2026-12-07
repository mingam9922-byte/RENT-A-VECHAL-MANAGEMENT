import { Link } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import DashboardLayout from './DashboardLayout';
import PageHeader from './PageHeader';
import EmptyState from '../components/common/EmptyState';
import Button from '../components/common/Button';

export default function RolePlaceholderPage({
  role,
  eyebrow,
  title,
  subtitle,
  moduleStepLabel = 'Upcoming Step',
  plannedCapabilities = [],
}) {
  return (
    <DashboardLayout role={role}>
      <PageHeader
        eyebrow={eyebrow || `${role} Portal`}
        title={title}
        subtitle={subtitle}
        actions={
          <Link to="/vehicles">
            <Button variant="outline" size="sm">
              View Public Fleet
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        }
      />

      <div className="space-y-6">
        <EmptyState
          icon={Layers}
          title={`${title} — Step 1 Route Scaffold`}
          description={`This page structure is ready under ${moduleStepLabel}. Full API wiring and interactive controls will be added in subsequent frontend steps.`}
        />

        {plannedCapabilities.length > 0 ? (
          <section className="editorial-card p-5">
            <h2 className="font-serif text-lg text-text-dark">Planned Scope for This View</h2>
            <ul className="mt-3 grid gap-2 text-sm text-text-muted sm:grid-cols-2">
              {plannedCapabilities.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
