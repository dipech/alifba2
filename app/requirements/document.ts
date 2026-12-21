import { indexSections } from '../../lib/requirements/annotations';
import { storefront } from '../../lib/requirements/storefront';
import { operations } from '../../lib/requirements/operations';

export const sections = [...storefront, ...operations];
export const blocks = indexSections(sections);
export const number = (index: number) => String(index + 1).padStart(2, '0');
