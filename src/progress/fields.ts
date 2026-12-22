export type Option = { value: string; label: string }
export type Field = { key: string; label: string; type?: 'text' | 'textarea' | 'date' | 'url' | 'select'; optional?: boolean; max?: number; options?: Option[]; initial?: string }
export function options(values: string[]): Option[] { return values.map(value => ({value,label:value})) }
export function field(key: string,label: string,max=4000,optional=false): Field { return {key,label,max,optional,type:'textarea'} }
export function select(key: string,label: string,choices: Option[],optional=false): Field { return {key,label,type:'select',options:choices,optional} }
export function date(key: string,label: string,optional=false,initial?: string): Field { return {key,label,type:'date',optional,initial} }
