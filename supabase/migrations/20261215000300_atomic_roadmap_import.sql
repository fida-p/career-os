-- Task 011B-2: atomic, owner-only import of the fixed v1 curriculum contract.
-- Additive migration; no seed data and no changes to earlier migrations.
begin;

create table careeros_private.roadmap_import_receipts (
  user_id uuid not null references public.profiles(user_id) on delete restrict,
  request_id uuid not null,
  document jsonb not null,
  roadmap_id uuid not null,
  version_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id,request_id),
  unique (user_id,version_id),
  foreign key (user_id,roadmap_id,version_id)
    references public.roadmap_versions(user_id,roadmap_id,id) on delete restrict
);
alter table careeros_private.roadmap_import_receipts enable row level security;
revoke all on table careeros_private.roadmap_import_receipts from public,anon,authenticated,service_role;

-- Internal validator implements ONLY the keywords used by the checked-in v1
-- schema. Rules are fixed by the migration; no API accepts a schema argument.
create function careeros_private.check_roadmap_import_node(
  p_value jsonb, p_rule jsonb, p_defs jsonb, p_path text
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_rule jsonb := p_rule;
  v_kind text;
  v_key text;
  v_dep text;
  v_child jsonb;
  v_number numeric;
  v_text text;
  v_pos bigint;
  v_len integer;
begin
  if v_rule ? '$ref' then
    v_rule := p_defs -> pg_catalog.split_part(v_rule->>'$ref','/',3);
  end if;
  if v_rule is null or p_value is null or pg_catalog.jsonb_typeof(p_value)='null' then
    raise exception 'Invalid import at %: missing or null value',p_path using errcode='22023';
  end if;
  v_kind := v_rule->>'type';
  if v_kind='integer' then
    if pg_catalog.jsonb_typeof(p_value) is distinct from 'number' then
      raise exception 'Invalid import at %: expected integer',p_path using errcode='22023';
    end if;
    v_number := (p_value #>> '{}')::numeric;
    if v_number <> pg_catalog.trunc(v_number)
      or (v_rule ? 'minimum' and v_number < (v_rule->>'minimum')::numeric)
      or (v_rule ? 'maximum' and v_number > (v_rule->>'maximum')::numeric) then
      raise exception 'Invalid import at %: integer out of range',p_path using errcode='22023';
    end if;
  elsif v_kind is not null and pg_catalog.jsonb_typeof(p_value) is distinct from v_kind then
    raise exception 'Invalid import at %: expected %',p_path,v_kind using errcode='22023';
  end if;
  if v_rule ? 'const' and p_value is distinct from (v_rule->'const') then
    raise exception 'Invalid import at %: unsupported value',p_path using errcode='22023';
  end if;
  if v_rule ? 'enum' and not exists (
    select 1 from pg_catalog.jsonb_array_elements(v_rule->'enum') as e(value) where e.value=p_value
  ) then raise exception 'Invalid import at %: unsupported value',p_path using errcode='22023'; end if;
  if v_kind='string' then
    v_text := p_value #>> '{}';
    v_len := pg_catalog.char_length(v_text);
    if (v_rule ? 'minLength' and v_len < (v_rule->>'minLength')::integer)
      or (v_rule ? 'maxLength' and v_len > (v_rule->>'maxLength')::integer) then
      raise exception 'Invalid import at %: text length out of range',p_path using errcode='22023';
    end if;
    if v_rule ? 'pattern' then
      if v_rule->>'pattern' = '\S' then
        -- ECMAScript whitespace set for the contract's nonblank text pattern.
        if pg_catalog.translate(v_text,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF','')='' then
          raise exception 'Invalid import at %: blank text',p_path using errcode='22023';
        end if;
      elsif v_text !~ (v_rule->>'pattern') then
        raise exception 'Invalid import at %: invalid identifier',p_path using errcode='22023';
      end if;
    end if;
  elsif v_kind='object' then
    for v_key in select pg_catalog.jsonb_array_elements_text(v_rule->'required') loop
      if not (p_value ? v_key) then
        raise exception 'Invalid import at %: missing field %',p_path,v_key using errcode='22023';
      end if;
    end loop;
    for v_key,v_child in select key,value from pg_catalog.jsonb_each(p_value) loop
      if not ((v_rule->'properties') ? v_key) then
        -- Do not echo arbitrary caller-supplied keys or contents into errors.
        raise exception 'Invalid import at %: unknown field',p_path using errcode='22023';
      end if;
      perform careeros_private.check_roadmap_import_node(v_child,v_rule->'properties'->v_key,p_defs,p_path||'.'||v_key);
    end loop;
    for v_key,v_child in select key,value from pg_catalog.jsonb_each(coalesce(v_rule->'dependentRequired','{}'::jsonb)) loop
      if p_value ? v_key then
        for v_dep in select pg_catalog.jsonb_array_elements_text(v_child) loop
          if not (p_value ? v_dep) then
            raise exception 'Invalid import at %: missing dependent field %',p_path,v_dep using errcode='22023';
          end if;
        end loop;
      end if;
    end loop;
  elsif v_kind='array' then
    v_len := pg_catalog.jsonb_array_length(p_value);
    if (v_rule ? 'minItems' and v_len < (v_rule->>'minItems')::integer)
      or (v_rule ? 'maxItems' and v_len > (v_rule->>'maxItems')::integer) then
      raise exception 'Invalid import at %: array length out of range',p_path using errcode='22023';
    end if;
    if (v_rule->>'uniqueItems')::boolean is true and exists (
      select 1 from pg_catalog.jsonb_array_elements(p_value) e(value) group by e.value having count(*)>1
    ) then raise exception 'Invalid import at %: duplicate array entry',p_path using errcode='22023'; end if;
    for v_child,v_pos in select value,ordinality from pg_catalog.jsonb_array_elements(p_value) with ordinality loop
      perform careeros_private.check_roadmap_import_node(v_child,v_rule->'items',p_defs,p_path||'['||(v_pos-1)::text||']');
    end loop;
  end if;
end; $$;

create function careeros_private.validate_roadmap_import_shape(p_document jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_schema constant jsonb := $schema${
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "CareerOS roadmap import v1",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "schema_version": {
      "const": 1,
      "type": "integer"
    },
    "request_id": {
      "type": "string",
      "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"
    },
    "roadmap": {
      "$ref": "#/$defs/roadmap"
    },
    "stages": {
      "type": "array",
      "minItems": 1,
      "maxItems": 20,
      "items": {
        "$ref": "#/$defs/stage"
      }
    }
  },
  "required": [
    "schema_version",
    "request_id",
    "roadmap",
    "stages"
  ],
  "$defs": {
    "key": {
      "type": "string",
      "pattern": "^[a-z][a-z0-9_-]{0,63}$"
    },
    "uuid": {
      "type": "string",
      "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
    },
    "title": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200,
      "pattern": "\\S"
    },
    "description": {
      "type": "string",
      "maxLength": 4000
    },
    "roadmap": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "title": {
          "$ref": "#/$defs/title"
        },
        "description": {
          "$ref": "#/$defs/description"
        },
        "existing_roadmap_id": {
          "$ref": "#/$defs/uuid"
        },
        "expected_latest_version": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483646
        }
      },
      "required": [
        "title"
      ],
      "dependentRequired": {
        "existing_roadmap_id": [
          "expected_latest_version"
        ],
        "expected_latest_version": [
          "existing_roadmap_id"
        ]
      }
    },
    "stage": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "title": {
          "$ref": "#/$defs/title"
        },
        "description": {
          "$ref": "#/$defs/description"
        },
        "phases": {
          "type": "array",
          "minItems": 1,
          "maxItems": 30,
          "items": {
            "$ref": "#/$defs/phase"
          }
        }
      },
      "required": [
        "title",
        "phases"
      ]
    },
    "phase": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "title": {
          "$ref": "#/$defs/title"
        },
        "description": {
          "$ref": "#/$defs/description"
        },
        "modules": {
          "type": "array",
          "minItems": 1,
          "maxItems": 30,
          "items": {
            "$ref": "#/$defs/module"
          }
        }
      },
      "required": [
        "title",
        "modules"
      ]
    },
    "module": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "title": {
          "$ref": "#/$defs/title"
        },
        "description": {
          "$ref": "#/$defs/description"
        },
        "topics": {
          "type": "array",
          "minItems": 1,
          "maxItems": 100,
          "items": {
            "$ref": "#/$defs/topic"
          }
        }
      },
      "required": [
        "title",
        "topics"
      ]
    },
    "topic": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "title": {
          "$ref": "#/$defs/title"
        },
        "description": {
          "$ref": "#/$defs/description"
        },
        "key": {
          "$ref": "#/$defs/key"
        },
        "existing_topic_id": {
          "$ref": "#/$defs/uuid"
        },
        "difficulty": {
          "enum": [
            "beginner",
            "intermediate",
            "advanced"
          ]
        },
        "estimated_minutes": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "priority": {
          "type": "integer",
          "minimum": 1,
          "maximum": 5
        },
        "target_level": {
          "type": "integer",
          "minimum": 0,
          "maximum": 5
        },
        "objectives": {
          "type": "array",
          "minItems": 1,
          "maxItems": 50,
          "items": {
            "$ref": "#/$defs/objective"
          }
        },
        "prerequisites": {
          "type": "array",
          "maxItems": 100,
          "uniqueItems": true,
          "items": {
            "$ref": "#/$defs/key"
          }
        }
      },
      "required": [
        "key",
        "title",
        "objectives",
        "prerequisites"
      ]
    },
    "objective": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "key": {
          "$ref": "#/$defs/key"
        },
        "existing_objective_id": {
          "$ref": "#/$defs/uuid"
        },
        "title": {
          "$ref": "#/$defs/title"
        },
        "description": {
          "type": "string",
          "minLength": 1,
          "maxLength": 4000,
          "pattern": "\\S"
        },
        "rubric": {
          "type": "string",
          "minLength": 1,
          "maxLength": 8000,
          "pattern": "\\S"
        },
        "target_level": {
          "type": "integer",
          "minimum": 0,
          "maximum": 5
        }
      },
      "required": [
        "key",
        "title",
        "description"
      ]
    }
  }
}$schema$::jsonb;
begin
  if p_document is null or pg_catalog.octet_length(p_document::text)>524288 then
    raise exception 'Import document must be at most 512 KiB' using errcode='22023';
  end if;
  perform careeros_private.check_roadmap_import_node(p_document,v_schema,v_schema->'$defs','$');
end; $$;
revoke all on function careeros_private.check_roadmap_import_node(jsonb,jsonb,jsonb,text),
  careeros_private.validate_roadmap_import_shape(jsonb) from public,anon,authenticated,service_role;

-- No direct table writes granted to clients. Owner identity is derived, never supplied.
create function public.import_roadmap(p_document jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_request uuid;
  v_receipt careeros_private.roadmap_import_receipts%rowtype;
  v_roadmap uuid;
  v_version uuid;
  v_version_number integer;
  v_latest integer;
  v_stage_id uuid;
  v_phase_id uuid;
  v_module_id uuid;
  v_member_id uuid;
  v_topic_id uuid;
  v_objective_id uuid;
  v_stage jsonb;
  v_phase jsonb;
  v_module jsonb;
  v_topic jsonb;
  v_objective jsonb;
  v_stage_pos bigint;
  v_phase_pos bigint;
  v_module_pos bigint;
  v_topic_pos bigint;
  v_objective_pos bigint;
  v_phase_count integer := 0;
  v_module_count integer := 0;
  v_topic_count integer := 0;
  v_objective_count integer := 0;
  v_edge_count integer := 0;
  v_key text;
  v_prereq text;
  v_keys text[] := array[]::text[];
  v_topic_keys text[] := array[]::text[];
  v_mapped_topics uuid[] := array[]::uuid[];
  v_mapped_objectives uuid[] := array[]::uuid[];
  v_edges jsonb := '[]'::jsonb;
  v_members jsonb := '{}'::jsonb;
begin
  if v_user is null or not careeros_private.is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  -- Serialize all imports by the same owner, including fresh-library retries.
  -- READ COMMITTED statements after this lock see the preceding committed receipt.
  perform 1 from public.profiles where user_id=v_user for update;
  if not found then raise exception 'Owner profile required' using errcode='42501'; end if;
  perform careeros_private.validate_roadmap_import_shape(p_document);
  v_request := (p_document->>'request_id')::uuid;
  select * into v_receipt from careeros_private.roadmap_import_receipts
    where user_id=v_user and request_id=v_request;
  if found then
    if v_receipt.document is distinct from p_document then
      raise exception 'Request ID already used for a different import' using errcode='22023';
    end if;
    select version_number into strict v_version_number from public.roadmap_versions
      where user_id=v_user and id=v_receipt.version_id and roadmap_id=v_receipt.roadmap_id;
    return pg_catalog.jsonb_build_object('roadmap_id',v_receipt.roadmap_id,'version_id',v_receipt.version_id,
      'version_number',v_version_number,'replayed',true);
  end if;

  if (p_document->'roadmap') ? 'existing_roadmap_id' then
    v_roadmap := (p_document->'roadmap'->>'existing_roadmap_id')::uuid;
    perform 1 from public.roadmaps where user_id=v_user and id=v_roadmap for update;
    if not found then raise exception 'Invalid roadmap mapping' using errcode='22023'; end if;
    select max(version_number) into v_latest from public.roadmap_versions where user_id=v_user and roadmap_id=v_roadmap;
    if v_latest is distinct from (p_document->'roadmap'->>'expected_latest_version')::numeric::integer then
      raise exception 'Roadmap changed; refresh the preview before importing' using errcode='22023';
    end if;
    v_version_number := v_latest+1;
  else
    v_version_number := 1;
  end if;

  -- Validate aggregate limits, unique keys, mapping ownership and the full graph
  -- before inserting any curriculum or receipt rows.
  for v_stage in select value from pg_catalog.jsonb_array_elements(p_document->'stages') loop
    for v_phase in select value from pg_catalog.jsonb_array_elements(v_stage->'phases') loop
      v_phase_count := v_phase_count+1;
      if v_phase_count>100 then raise exception 'Import exceeds 100 phases' using errcode='22023'; end if;
      for v_module in select value from pg_catalog.jsonb_array_elements(v_phase->'modules') loop
        v_module_count := v_module_count+1;
        if v_module_count>200 then raise exception 'Import exceeds 200 modules' using errcode='22023'; end if;
        for v_topic in select value from pg_catalog.jsonb_array_elements(v_module->'topics') loop
          v_topic_count := v_topic_count+1;
          if v_topic_count>500 then raise exception 'Import exceeds 500 topics' using errcode='22023'; end if;
          v_key := v_topic->>'key';
          if v_key=any(v_keys) then raise exception 'Duplicate curriculum key' using errcode='22023'; end if;
          v_keys := pg_catalog.array_append(v_keys,v_key);
          v_topic_keys := pg_catalog.array_append(v_topic_keys,v_key);
          v_topic_id := (v_topic->>'existing_topic_id')::uuid;
          if v_topic_id is not null then
            if v_topic_id=any(v_mapped_topics) or not exists (select 1 from public.topics where user_id=v_user and id=v_topic_id) then
              raise exception 'Invalid or duplicate topic mapping' using errcode='22023';
            end if;
            v_mapped_topics := pg_catalog.array_append(v_mapped_topics,v_topic_id);
          end if;
          for v_objective in select value from pg_catalog.jsonb_array_elements(v_topic->'objectives') loop
            v_objective_count := v_objective_count+1;
            if v_objective_count>1000 then raise exception 'Import exceeds 1000 objectives' using errcode='22023'; end if;
            if (v_objective->>'key')=any(v_keys) then raise exception 'Duplicate curriculum key' using errcode='22023'; end if;
            v_keys := pg_catalog.array_append(v_keys,v_objective->>'key');
            v_objective_id := (v_objective->>'existing_objective_id')::uuid;
            if v_objective_id is not null then
              if v_topic_id is null or v_objective_id=any(v_mapped_objectives) or not exists (
                select 1 from public.learning_objectives where user_id=v_user and topic_id=v_topic_id and id=v_objective_id
              ) then raise exception 'Invalid or duplicate objective mapping' using errcode='22023'; end if;
              v_mapped_objectives := pg_catalog.array_append(v_mapped_objectives,v_objective_id);
            end if;
          end loop;
          for v_prereq in select pg_catalog.jsonb_array_elements_text(v_topic->'prerequisites') loop
            v_edge_count := v_edge_count+1;
            if v_edge_count>2000 then raise exception 'Import exceeds 2000 prerequisite edges' using errcode='22023'; end if;
            if v_prereq=v_key then raise exception 'Self prerequisite' using errcode='22023'; end if;
            v_edges := v_edges || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('source',v_key,'target',v_prereq));
          end loop;
        end loop;
      end loop;
    end loop;
  end loop;
  if exists (select 1 from pg_catalog.jsonb_array_elements(v_edges) e(value)
    where not ((e.value->>'target')=any(v_topic_keys))) then
    raise exception 'Missing prerequisite topic' using errcode='22023';
  end if;
  if exists (
    with recursive edges(source_key,target_key) as (
      select e.value->>'source',e.value->>'target' from pg_catalog.jsonb_array_elements(v_edges) e(value)
    ), reach(source_key,target_key) as (
      select source_key,target_key from edges
      union
      select r.source_key,e.target_key from reach r join edges e on e.source_key=r.target_key
    ) select 1 from reach where source_key=target_key
  ) then raise exception 'Prerequisite cycle' using errcode='22023'; end if;

  if v_roadmap is null then
    insert into public.roadmaps(user_id,title,description)
      values(v_user,p_document->'roadmap'->>'title',p_document->'roadmap'->>'description') returning id into v_roadmap;
  end if;
  insert into public.roadmap_versions(user_id,roadmap_id,version_number,title,description)
    values(v_user,v_roadmap,v_version_number,p_document->'roadmap'->>'title',p_document->'roadmap'->>'description') returning id into v_version;
  for v_stage,v_stage_pos in select value,ordinality from pg_catalog.jsonb_array_elements(p_document->'stages') with ordinality loop
    insert into public.roadmap_stages(user_id,version_id,title,description,position)
      values(v_user,v_version,v_stage->>'title',v_stage->>'description',v_stage_pos::integer) returning id into v_stage_id;
    for v_phase,v_phase_pos in select value,ordinality from pg_catalog.jsonb_array_elements(v_stage->'phases') with ordinality loop
      insert into public.roadmap_phases(user_id,version_id,stage_id,title,description,position)
        values(v_user,v_version,v_stage_id,v_phase->>'title',v_phase->>'description',v_phase_pos::integer) returning id into v_phase_id;
      for v_module,v_module_pos in select value,ordinality from pg_catalog.jsonb_array_elements(v_phase->'modules') with ordinality loop
        insert into public.roadmap_modules(user_id,version_id,phase_id,title,description,position)
          values(v_user,v_version,v_phase_id,v_module->>'title',v_module->>'description',v_module_pos::integer) returning id into v_module_id;
        for v_topic,v_topic_pos in select value,ordinality from pg_catalog.jsonb_array_elements(v_module->'topics') with ordinality loop
          v_topic_id := (v_topic->>'existing_topic_id')::uuid;
          if v_topic_id is null then
            insert into public.topics(user_id,title) values(v_user,v_topic->>'title') returning id into v_topic_id;
          end if;
          insert into public.roadmap_topics(user_id,version_id,module_id,topic_id,title,description,position,difficulty,estimated_minutes,priority,target_level)
            values(v_user,v_version,v_module_id,v_topic_id,v_topic->>'title',v_topic->>'description',v_topic_pos::integer,
              v_topic->>'difficulty',(v_topic->>'estimated_minutes')::numeric::integer,(v_topic->>'priority')::numeric::integer,(v_topic->>'target_level')::numeric::smallint)
            returning id into v_member_id;
          v_members := v_members || pg_catalog.jsonb_build_object(v_topic->>'key',v_member_id);
          for v_objective,v_objective_pos in select value,ordinality from pg_catalog.jsonb_array_elements(v_topic->'objectives') with ordinality loop
            v_objective_id := (v_objective->>'existing_objective_id')::uuid;
            if v_objective_id is null then
              insert into public.learning_objectives(user_id,topic_id,title) values(v_user,v_topic_id,v_objective->>'title') returning id into v_objective_id;
            end if;
            insert into public.roadmap_objectives(user_id,version_id,roadmap_topic_id,topic_id,objective_id,title,description,rubric,position,target_level)
              values(v_user,v_version,v_member_id,v_topic_id,v_objective_id,v_objective->>'title',v_objective->>'description',
                v_objective->>'rubric',v_objective_pos::integer,(v_objective->>'target_level')::numeric::smallint);
          end loop;
        end loop;
      end loop;
    end loop;
  end loop;
  insert into public.topic_prerequisites(user_id,version_id,roadmap_topic_id,prerequisite_topic_id)
    select v_user,v_version,(v_members->>(e.value->>'source'))::uuid,(v_members->>(e.value->>'target'))::uuid
    from pg_catalog.jsonb_array_elements(v_edges) e(value);
  update public.roadmap_versions set status='published' where user_id=v_user and id=v_version;
  insert into careeros_private.roadmap_import_receipts(user_id,request_id,document,roadmap_id,version_id)
    values(v_user,v_request,p_document,v_roadmap,v_version);
  return pg_catalog.jsonb_build_object('roadmap_id',v_roadmap,'version_id',v_version,'version_number',v_version_number,'replayed',false);
end; $$;
revoke all on function public.import_roadmap(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.import_roadmap(jsonb) to authenticated;
commit;
