import { readFileSync } from 'node:fs';

export const schema = JSON.parse(readFileSync(new URL('../data/record.schema.json', import.meta.url), 'utf8'));

/**
 * Checks a value against the part of JSON Schema the record uses, and lists every
 * problem with where it is, e.g. `publications[2].year: should be an integer`.
 */
export function check(value, rule, at = 'record', problems = []) {
    if (rule.$ref) rule = rule.$ref.split('/').slice(1).reduce((r, k) => r[k], schema);
    if (rule.anyOf) {
        if (!rule.anyOf.some(r => check(value, r, at, []).length === 0)) problems.push(`${at}: ${JSON.stringify(value)} is not allowed here`);
        return problems;
    }
    if ('const' in rule && value !== rule.const) problems.push(`${at}: should be ${JSON.stringify(rule.const)}`);
    if (rule.enum && !rule.enum.includes(value)) problems.push(`${at}: "${value}" should be one of: ${rule.enum.join(', ')}`);
    const type = Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value;
    if (rule.type && !(rule.type === type || (rule.type === 'number' && type === 'integer'))) {
        problems.push(`${at}: should be ${rule.type === 'integer' ? 'an integer' : `a${/^[aeiou]/.test(rule.type) ? 'n' : ''} ${rule.type}`}, not ${type}`);
        return problems;
    }
    if (type === 'string' && rule.pattern && !new RegExp(rule.pattern).test(value)) problems.push(`${at}: "${value}" is not in the right form${rule.description ? ` (${rule.description})` : ''}`);
    if (type === 'integer' && rule.minimum !== undefined && value < rule.minimum) problems.push(`${at}: ${value} is too small`);
    if (type === 'integer' && rule.maximum !== undefined && value > rule.maximum) problems.push(`${at}: ${value} is too large`);
    if (type === 'array') {
        if (rule.minItems && value.length < rule.minItems) problems.push(`${at}: needs at least ${rule.minItems}`);
        if (rule.items) value.forEach((v, i) => check(v, rule.items, `${at}[${i}]`, problems));
    }
    if (type === 'object') {
        for (const key of rule.required || []) if (!(key in value)) problems.push(`${at}: missing ${key}`);
        for (const [key, v] of Object.entries(value)) {
            if (rule.properties?.[key]) check(v, rule.properties[key], `${at}.${key}`, problems);
            else if (rule.additionalProperties === false) problems.push(`${at}: unknown field "${key}" (known: ${Object.keys(rule.properties || {}).join(', ')})`);
        }
    }
    return problems;
}
