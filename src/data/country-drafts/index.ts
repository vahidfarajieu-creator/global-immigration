import type { CountryDraft } from "./types";
import { AE } from "./ae";
import { AU } from "./au";
import { CA } from "./ca";
import { CH } from "./ch";
import { DE } from "./de";
import { ES } from "./es";
import { FR } from "./fr";
import { GB } from "./gb";
import { IE } from "./ie";
import { IT } from "./it";
import { JP } from "./jp";
import { KR } from "./kr";
import { NL } from "./nl";
import { NZ } from "./nz";
import { PT } from "./pt";
import { QA } from "./qa";
import { SA } from "./sa";
import { SG } from "./sg";
import { US } from "./us";

/** Researched drafts in the order of the country list. Unverified: see scripts/load-country-drafts.ts. */
export const COUNTRY_DRAFTS: readonly CountryDraft[] = [US, CA, GB, IE, DE, FR, ES, PT, NL, IT, CH, AU, NZ, AE, SA, QA, SG, JP, KR];
