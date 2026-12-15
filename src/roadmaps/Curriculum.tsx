import { allTopics, changedCriteria, type Curriculum, type Objective } from './import'
import type { Version } from './library'

export function Compare({ versions, selected, onChange, disabled }: {
  versions: Version[]; selected?: Version; onChange: (version?: Version) => void; disabled?: boolean
}) {
  const options = versions.filter(v => v.status === 'published')
  if (!options.length) return null
  return <label className="roadmap-compare">Compare with a saved version
    <select value={selected?.id ?? ''} disabled={disabled} onChange={e => onChange(options.find(v => v.id === e.target.value))}>
      <option value="">No comparison</option>
      {options.map(v => <option key={v.id} value={v.id}>{v.title} · v{v.version_number} · {v.roadmap_id.slice(0, 8)}</option>)}
    </select>
  </label>
}

function Criteria({ current, previous }: { current: Objective; previous?: Objective }) {
  if (!previous) return <p className="muted">No earlier criteria available for comparison.</p>
  const changes = changedCriteria(previous, current)
  if (!changes.length) return <p className="muted">Criteria unchanged.</p>
  return <div className="roadmap-changes">
    <strong>Changed criteria · Reassess before reusing evidence</strong>
    {changes.map(field => <p key={field}>Previous {field.replace('_', ' ')} · {previous[field] ?? 'Unset'}</p>)}
  </div>
}

export function Outline({ curriculum, previous, importing = false }: {
  curriculum: Curriculum; previous?: Curriculum; importing?: boolean
}) {
  const topics = allTopics(curriculum)
  const objectives = topics.flatMap(topic => topic.objectives)
  const names = new Map(topics.map(t => [t.key, t.title]))
  const earlier = previous ? allTopics(previous) : []
  const history = new Map(earlier.flatMap(t => t.objectives).map(o => [o.existing_objective_id, o]))
  const topicIds = new Set(topics.map(t => t.existing_topic_id))
  const objectiveIds = new Set(objectives.map(o => o.existing_objective_id))
  const missingTopics = earlier.filter(t => !topicIds.has(t.existing_topic_id))
  const missingObjectives = [...history.values()].filter(o => !objectiveIds.has(o.existing_objective_id))
  const sharedTopics = topics.filter(t => t.existing_topic_id).length
  const sharedObjectives = objectives.filter(o => o.existing_objective_id).length
  return <div className="roadmap-outline">
    <h3>{curriculum.roadmap.title}</h3>
    {curriculum.roadmap.description && <p>{curriculum.roadmap.description}</p>}
    <p className="muted">{curriculum.stages.length} stages · {topics.length} topics · {objectives.length} objectives</p>
    {importing && <p className="settings-success">
      Topics · {topics.length - sharedTopics} new, {sharedTopics} reused<br/>
      Objectives · {objectives.length - sharedObjectives} new, {sharedObjectives} reused
    </p>}
    {previous && <details>
      <summary>Only in comparison version · {missingTopics.length} topics, {missingObjectives.length} objectives</summary>
      {missingTopics.map(t => <p key={t.key}>Topic · {t.title}</p>)}
      {missingObjectives.map(o => <p key={o.key}>Objective · {o.title}</p>)}
    </details>}
    {curriculum.stages.map((stage, i) => <details className="roadmap-stage" key={i} open>
      <summary>Stage {i + 1} · {stage.title}</summary>
      {stage.description && <p>{stage.description}</p>}
      {stage.phases.map((phase, j) => <div key={j}>
        <h4>Phase {j + 1} · {phase.title}</h4>
        {phase.description && <p>{phase.description}</p>}
        {phase.modules.map((module, k) => <div key={k}>
          <h5>Module {k + 1} · {module.title}</h5>
          {module.description && <p>{module.description}</p>}
          {module.topics.map(t => <div className="roadmap-topic" key={t.key}>
            <h6>{t.title}</h6>
            {t.description && <p>{t.description}</p>}
            <p className="muted">{importing && (t.existing_topic_id ? 'Reused topic · ' : 'New topic · ')}
              {t.key}{t.existing_topic_id && ' · ' + t.existing_topic_id}</p>
            <p>{[t.difficulty, t.estimated_minutes && t.estimated_minutes + ' min', t.priority && 'Priority ' + t.priority,
              t.target_level != null && 'Target L' + t.target_level].filter(Boolean).join(' · ')}</p>
            <p>Prerequisites · {t.prerequisites.map(key => names.get(key) + ' (' + key + ')').join(', ') || 'None'}</p>
            <ol>{t.objectives.map(o => <li key={o.key}>
              <strong>{o.title}</strong>{o.target_level != null && ' · Target L' + o.target_level}
              <p>{o.description}</p>
              {o.rubric && <p>Rubric · {o.rubric}</p>}
              <p className="muted">{importing && (o.existing_objective_id ? 'Reused objective · ' : 'New objective · ')}
                {o.key}{o.existing_objective_id && ' · ' + o.existing_objective_id}</p>
              {o.existing_objective_id && (importing || previous) && <Criteria current={o} previous={history.get(o.existing_objective_id)}/>}
            </li>)}</ol>
          </div>)}
        </div>)}
      </div>)}
    </details>)}
  </div>
}
