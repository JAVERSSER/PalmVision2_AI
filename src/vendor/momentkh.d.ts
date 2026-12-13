/** Types for the parts of MomentKH (vendored, MIT) that the app uses. */
export interface KhmerDateInfo {
  day: number;
  moonPhase: number;
  moonPhaseName: string;
  monthIndex: number;
  monthName: string;
  beYear: number;
  jsYear: number;
  /** 0 = Rat (ជូត) … 11 = Pig (កុរ). */
  animalYear: number;
  animalYearName: string;
  sak: number;
  sakName: string;
  dayOfWeek: number;
  dayOfWeekName: string;
}

export interface KhmerConversionResult {
  khmer: KhmerDateInfo;
}

export declare function fromGregorian(
  year: number,
  month: number,
  day: number,
  hour?: number,
  minute?: number,
  second?: number,
): KhmerConversionResult;

export declare function format(khmerData: KhmerConversionResult, formatString?: string): string;
