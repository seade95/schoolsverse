import { cn } from "@/lib/utils";
import manifest from "@/content/image-manifest.json";
import { ACCENT_PRESETS } from "@/lib/design-tokens";

export default function StyleguideImagesPage() {
  const levels = manifest.levels;
  const sections = manifest.sections;
  return (
    <section className="sv-section bg-white">
      <div className="sv-container">
        <h1 className="text-3xl font-bold text-ink mb-8">Image-to-Content Mapping Styleguide</h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

          {/* Level Images */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-ink-muted mb-4">Level Images</h2>
            {Object.entries(manifest.levels).map(([key, data]) => (
              <div key={key} className="border rounded-card p-4 hover:border-green-700 transition-colors">
                <h3 className="text-semibold text-ink mb-2">{key}</h3>
                <p className="text-sm text-ink-muted mb-2">Age band: {data.ageBand}</p>
                <p className="text-sm text-ink-muted mb-2">Alt text: "{data.altText}"</p>
                <p className="text-xs text-ink-muted">Source: {data.sourceFile}</p>
                {data.notes && <p className="text-caption text-ink-muted small">Notes: {data.notes}</p>}
                {!data.verified && (
                  <span className="text-danger text-xs inline-block mt-1">⚠️ Not verified</span>
                )}
              </div>
            ))}
          </div>

          {/* Section Images */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-ink-muted mb-4">Section Images</h2>
            {Object.entries(manifest.sections).map(([key, data]) => (
              <div key={key} className="border rounded-card p-4 hover:border-green-700 transition-colors">
                <h3 className="text-semibold text-ink mb-2">{key}</h3>
                <p className="text-sm text-ink-muted mb-2">Alt text: "{data.altText}"</p>
                <p className="text-xs text-ink-muted">Source: {data.sourceFile}</p>
                {data.notes && <p className="text-caption text-ink-muted small">Notes: {data.notes}</p>}
                {!data.verified && (
                  <span className="text-danger text-xs inline-block mt-1">⚠️ Not verified</span>
                )}
              </div>
            ))}
          </div>

        </div>

      </div>
    </section>
  );
}