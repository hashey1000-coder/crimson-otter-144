/**
 * What a published number actually measures. Sources across Canada publish
 * different things; we never present one as another. Every hospital row has a
 * `metric` key and every page that shows a figure shows its label.
 */
export type MetricKey =
  | "est_wait_physician"
  | "est_wait_after_triage"
  | "wait_90pct_physician"
  | "predicted_wait_historical"
  | "predicted_wait_majority"
  | "avg_wait_6h"
  | "est_wait_nonpriority"
  | "avg_wait_current"
  | "longest_expected_wait"
  | "est_wait_less_urgent"
  | "visit_length_range"
  | "predicted_wait_range_less_urgent"
  | "wait_80pct_physician"
  | "observed_wait_range_2h"
  | "avg_wait_recent"
  | "none";

export interface Metric {
  key: MetricKey;
  /** Short label shown next to a number */
  label: string;
  /** One-sentence explanation for hospital pages */
  explain: string;
}

export const METRICS: Record<MetricKey, Metric> = {
  est_wait_physician: {
    key: "est_wait_physician",
    label: "Estimated wait to see a doctor",
    explain:
      "An estimate, published by the health authority, of how long a patient registering now may wait before first being seen by a physician (or nurse practitioner). It is not the total time you will spend in the department.",
  },
  est_wait_after_triage: {
    key: "est_wait_after_triage",
    label: "Estimated wait after triage to see a doctor",
    explain:
      "Island Health's estimate, based on current ER activity and updated about every 5 minutes, of how long a patient may wait after triage to see a doctor or nurse practitioner. Time before triage is not included.",
  },
  wait_90pct_physician: {
    key: "wait_90pct_physician",
    label: "Wait for 9 in 10 patients to see a doctor",
    explain:
      "The time within which almost all patients (9 out of 10) are seen by a physician, as published by the health authority or hospital (edwaittimes.ca in BC). Most people are seen sooner than this.",
  },
  predicted_wait_historical: {
    key: "predicted_wait_historical",
    label: "Predicted wait (from past patterns)",
    explain:
      "A prediction based on historical patterns for this time of day, not a live count of who is in the department. Island Health says the data behind it is refreshed about once a day.",
  },
  predicted_wait_majority: {
    key: "predicted_wait_majority",
    label: "Predicted wait for most patients",
    explain:
      "The hospital's prediction of the time within which the majority of patients arriving now will be seen. It is updated every 15 minutes.",
  },
  avg_wait_6h: {
    key: "avg_wait_6h",
    label: "Average wait to see a doctor (last 6 hours)",
    explain:
      "The average time patients waited to see a doctor over the previous six hours, as published by Hamilton Health Sciences and St. Joseph's Healthcare Hamilton. It looks back, so it can lag behind a sudden change.",
  },
  est_wait_nonpriority: {
    key: "est_wait_nonpriority",
    label: "Estimated wait for a non-priority case",
    explain:
      "The Government of Quebec's estimate of how long a non-priority patient arriving in the waiting room would wait to see a doctor. It is updated hourly and urgent cases are seen first.",
  },
  avg_wait_current: {
    key: "avg_wait_current",
    label: "Current average wait to see a doctor",
    explain:
      "The hospital's current average wait to see a doctor or nurse practitioner, based on patients in the department now. Hospitals start the clock at slightly different points (registration or triage), so compare only within one hospital group.",
  },
  longest_expected_wait: {
    key: "longest_expected_wait",
    label: "Longest expected wait to see a doctor",
    explain:
      "The hospital's estimate of the longest wait, from arrival, to see a doctor or nurse practitioner. Many patients are seen sooner.",
  },
  est_wait_less_urgent: {
    key: "est_wait_less_urgent",
    label: "Estimated wait for less urgent patients",
    explain:
      "The hospital's estimate of how long patients with non-urgent or less urgent concerns may wait to see a physician. Urgent cases are seen first.",
  },
  visit_length_range: {
    key: "visit_length_range",
    label: "Projected total visit length",
    explain:
      "New Brunswick's projected range for the total length of an emergency department visit, from arrival to leaving. It is not the wait to see a health-care professional. It is updated about every 15 minutes from current and historical data.",
  },
  predicted_wait_range_less_urgent: {
    key: "predicted_wait_range_less_urgent",
    label: "Predicted wait range to see a doctor (less urgent patients)",
    explain:
      "Nova Scotia Health's predicted range, from historical and current emergency department data and updated hourly, of how long less urgent patients (CTAS 3 to 5) arriving in the next hour will wait to see a doctor or nurse practitioner. Nova Scotia Health says about 7 in 10 patients are seen before the upper figure.",
  },
  wait_80pct_physician: {
    key: "wait_80pct_physician",
    label: "Wait for 8 in 10 patients to see a doctor",
    explain:
      "The time within which 8 out of 10 patients (the 80th percentile) are seen by a doctor after triage, as published by the hospital from recent patients. Most people are seen sooner than this.",
  },
  observed_wait_range_2h: {
    key: "observed_wait_range_2h",
    label: "Observed wait to see a doctor (past 2 hours)",
    explain:
      "The range of waits to see a physician that the hospital observed over the past two hours, from the average to the longer waits most patients had. It is refreshed about every 15 minutes and looks back, so it can lag behind a sudden change.",
  },
  avg_wait_recent: {
    key: "avg_wait_recent",
    label: "Average wait to see a doctor (recent patients)",
    explain:
      "The hospital's average of how long recent patients waited, from triage, to first be seen by a doctor. It looks back, so it can lag behind a sudden change.",
  },
  none: {
    key: "none",
    label: "No live data published",
    explain:
      "This department's operator does not publish a live wait that we can read. Call 811 (or your province's health line) for advice, or 911 in an emergency.",
  },
};

/** Metrics published as a range: shown as the band, never charted as a single line. */
export const RANGE_METRICS: ReadonlySet<string> = new Set(["visit_length_range", "predicted_wait_range_less_urgent", "observed_wait_range_2h"]);

export function metricFor(key: string | null | undefined): Metric {
  return METRICS[(key as MetricKey) ?? "none"] ?? METRICS.none;
}
