-- Auto-generated from docs/dynamisia_metric_catalogue_510.xlsx (master 510-metric seed)
-- Creates all 510 versioned SQL views (v_kpi_<metric_key>) with uniform schema:
--   (metric_date DATE, value NUMERIC(18,4), numerator NUMERIC(18,4), denominator NUMERIC(18,4), sample_size BIGINT, currency CHAR(3))

CREATE OR REPLACE VIEW v_kpi_published_campaigns AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM campaigns WHERE published_at IS NOT NULL;

CREATE OR REPLACE VIEW v_kpi_published_slots AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'published_slots';

CREATE OR REPLACE VIEW v_kpi_open_slots_now AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'open_slots_now';

CREATE OR REPLACE VIEW v_kpi_campaign_fill_rate AS
WITH slots AS (
  SELECT cs.status FROM campaign_slots cs
  JOIN campaigns c ON c.id = cs.campaign_id
  WHERE c.published_at IS NOT NULL AND NOT (cs.closed_by_brand AND cs.status = 'closed')
)
SELECT CURRENT_DATE AS metric_date,
       CASE WHEN COUNT(*) = 0 THEN NULL ELSE ROUND((COUNT(*) FILTER (WHERE status = 'filled'))::NUMERIC * 100 / COUNT(*), 4) END AS value,
       (COUNT(*) FILTER (WHERE status = 'filled'))::NUMERIC(18,4) AS numerator,
       COUNT(*)::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM slots;

CREATE OR REPLACE VIEW v_kpi_creator_match_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_match_rate';

CREATE OR REPLACE VIEW v_kpi_campaigns_with_zero_applications_after_48_h AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'campaigns_with_zero_applications_after_48_h';

CREATE OR REPLACE VIEW v_kpi_applications_per_published_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'applications_per_published_campaign';

CREATE OR REPLACE VIEW v_kpi_applications_per_open_slot AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'applications_per_open_slot';

CREATE OR REPLACE VIEW v_kpi_staff_approved_applications_per_slot AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'staff_approved_applications_per_slot';

CREATE OR REPLACE VIEW v_kpi_median_time_to_first_application AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_time_to_first_application';

CREATE OR REPLACE VIEW v_kpi_median_time_to_third_application AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_time_to_third_application';

CREATE OR REPLACE VIEW v_kpi_invitations_per_published_slot AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'invitations_per_published_slot';

CREATE OR REPLACE VIEW v_kpi_invitation_acceptance_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'invitation_acceptance_rate';

CREATE OR REPLACE VIEW v_kpi_invitation_expiry_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'invitation_expiry_rate';

CREATE OR REPLACE VIEW v_kpi_managed_match_requests AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'managed_match_requests';

CREATE OR REPLACE VIEW v_kpi_managed_shortlists_delivered_within_48_h AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'managed_shortlists_delivered_within_48_h';

CREATE OR REPLACE VIEW v_kpi_median_creators_per_managed_shortlist AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_creators_per_managed_shortlist';

CREATE OR REPLACE VIEW v_kpi_supply_demand_ratio_by_niche AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'supply_demand_ratio_by_niche';

CREATE OR REPLACE VIEW v_kpi_niches_with_no_eligible_creator AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'niches_with_no_eligible_creator';

CREATE OR REPLACE VIEW v_kpi_eligible_creators_per_open_slot AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'eligible_creators_per_open_slot';

CREATE OR REPLACE VIEW v_kpi_language_coverage_gap AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'language_coverage_gap';

CREATE OR REPLACE VIEW v_kpi_country_coverage_gap AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'country_coverage_gap';

CREATE OR REPLACE VIEW v_kpi_approved_creators_available_now AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM creator_profiles WHERE verification_status = 'approved' AND availability = 'available';

CREATE OR REPLACE VIEW v_kpi_creators_at_capacity AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_at_capacity';

CREATE OR REPLACE VIEW v_kpi_creator_utilisation AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_utilisation';

CREATE OR REPLACE VIEW v_kpi_active_creators AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'active_creators';

CREATE OR REPLACE VIEW v_kpi_dormant_approved_creators AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dormant_approved_creators';

CREATE OR REPLACE VIEW v_kpi_brands_with_an_open_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_with_an_open_campaign';

CREATE OR REPLACE VIEW v_kpi_slots_per_published_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'slots_per_published_campaign';

CREATE OR REPLACE VIEW v_kpi_average_budget_per_slot AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'average_budget_per_slot';

CREATE OR REPLACE VIEW v_kpi_median_budget_per_slot AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_budget_per_slot';

CREATE OR REPLACE VIEW v_kpi_slots_below_the_creator_s_starting_fee AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'slots_below_the_creator_s_starting_fee';

CREATE OR REPLACE VIEW v_kpi_replacement_requests AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'replacement_requests';

CREATE OR REPLACE VIEW v_kpi_replacement_filled_within_48_h AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'replacement_filled_within_48_h';

CREATE OR REPLACE VIEW v_kpi_slots_closed_unfilled AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'slots_closed_unfilled';

CREATE OR REPLACE VIEW v_kpi_campaigns_cancelled_before_selection AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'campaigns_cancelled_before_selection';

CREATE OR REPLACE VIEW v_kpi_recurring_cycles_started AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'recurring_cycles_started';

CREATE OR REPLACE VIEW v_kpi_recurring_cycles_skipped_unfunded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'recurring_cycles_skipped_unfunded';

CREATE OR REPLACE VIEW v_kpi_cross_niche_recommendations_shown AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'cross_niche_recommendations_shown';

CREATE OR REPLACE VIEW v_kpi_cross_niche_application_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'cross_niche_application_rate';

CREATE OR REPLACE VIEW v_kpi_cross_niche_staff_approval_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'cross_niche_staff_approval_rate';

CREATE OR REPLACE VIEW v_kpi_pending_staff_review_queue_size AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'pending_staff_review_queue_size';

CREATE OR REPLACE VIEW v_kpi_oldest_item_in_staff_review AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'oldest_item_in_staff_review';

CREATE OR REPLACE VIEW v_kpi_staff_decisions_per_day AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'staff_decisions_per_day';

CREATE OR REPLACE VIEW v_kpi_staff_decline_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'staff_decline_rate';

CREATE OR REPLACE VIEW v_kpi_staff_decisions_undone AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'staff_decisions_undone';

CREATE OR REPLACE VIEW v_kpi_campaigns_published_per_week AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'campaigns_published_per_week';

CREATE OR REPLACE VIEW v_kpi_active_campaigns AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM v_active_campaigns;

CREATE OR REPLACE VIEW v_kpi_first_version_approval_rate AS
WITH v1 AS (
  SELECT decision FROM submissions WHERE version_no = 1 AND decision IS NOT NULL
)
SELECT CURRENT_DATE AS metric_date,
       CASE WHEN COUNT(*) = 0 THEN NULL ELSE ROUND((COUNT(*) FILTER (WHERE decision = 'approved'))::NUMERIC * 100 / COUNT(*), 4) END AS value,
       (COUNT(*) FILTER (WHERE decision = 'approved'))::NUMERIC(18,4) AS numerator,
       COUNT(*)::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM v1;

CREATE OR REPLACE VIEW v_kpi_revision_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_rate';

CREATE OR REPLACE VIEW v_kpi_revision_rounds_per_approved_job AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_rounds_per_approved_job';

CREATE OR REPLACE VIEW v_kpi_jobs_using_all_included_revisions AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'jobs_using_all_included_revisions';

CREATE OR REPLACE VIEW v_kpi_extra_revision_requests AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'extra_revision_requests';

CREATE OR REPLACE VIEW v_kpi_revision_requests_with_a_timestamp AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_requests_with_a_timestamp';

CREATE OR REPLACE VIEW v_kpi_revision_comments_per_request AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_comments_per_request';

CREATE OR REPLACE VIEW v_kpi_revision_reason_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_reason_mix';

CREATE OR REPLACE VIEW v_kpi_approval_at_version_2 AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approval_at_version_2';

CREATE OR REPLACE VIEW v_kpi_approval_at_version_3_or_later AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approval_at_version_3_or_later';

CREATE OR REPLACE VIEW v_kpi_rejection_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'rejection_rate';

CREATE OR REPLACE VIEW v_kpi_rejection_reason_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'rejection_reason_mix';

CREATE OR REPLACE VIEW v_kpi_deliverables_returned_at_moderation AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'deliverables_returned_at_moderation';

CREATE OR REPLACE VIEW v_kpi_deliverables_blocked_for_safety AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'deliverables_blocked_for_safety';

CREATE OR REPLACE VIEW v_kpi_pre_check_reason_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'pre_check_reason_mix';

CREATE OR REPLACE VIEW v_kpi_assets_per_submission AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_per_submission';

CREATE OR REPLACE VIEW v_kpi_submissions_with_raw_footage AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'submissions_with_raw_footage';

CREATE OR REPLACE VIEW v_kpi_submissions_with_all_assets_mapped AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'submissions_with_all_assets_mapped';

CREATE OR REPLACE VIEW v_kpi_wrong_aspect_ratio_share AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'wrong_aspect_ratio_share';

CREATE OR REPLACE VIEW v_kpi_video_length_within_brief AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'video_length_within_brief';

CREATE OR REPLACE VIEW v_kpi_brief_confirmations_ticked AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brief_confirmations_ticked';

CREATE OR REPLACE VIEW v_kpi_brief_acknowledged_before_production AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brief_acknowledged_before_production';

CREATE OR REPLACE VIEW v_kpi_brief_updates_after_selection AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brief_updates_after_selection';

CREATE OR REPLACE VIEW v_kpi_hooks_delivered_per_job AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'hooks_delivered_per_job';

CREATE OR REPLACE VIEW v_kpi_brand_rating_of_delivered_work AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_rating_of_delivered_work';

CREATE OR REPLACE VIEW v_kpi_approval_rate_by_objective AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approval_rate_by_objective';

CREATE OR REPLACE VIEW v_kpi_approval_rate_by_format AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approval_rate_by_format';

CREATE OR REPLACE VIEW v_kpi_approval_rate_by_creator_skill_level AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approval_rate_by_creator_skill_level';

CREATE OR REPLACE VIEW v_kpi_approval_rate_with_dyna_brief AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approval_rate_with_dyna_brief';

CREATE OR REPLACE VIEW v_kpi_approval_rate_without_dyna_brief AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approval_rate_without_dyna_brief';

CREATE OR REPLACE VIEW v_kpi_dyna_brief_approval_lift AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dyna_brief_approval_lift';

CREATE OR REPLACE VIEW v_kpi_revision_rate_with_dyna_brief AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_rate_with_dyna_brief';

CREATE OR REPLACE VIEW v_kpi_briefs_with_a_do_not_say_section AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'briefs_with_a_do_not_say_section';

CREATE OR REPLACE VIEW v_kpi_briefs_with_a_shot_list AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'briefs_with_a_shot_list';

CREATE OR REPLACE VIEW v_kpi_brief_placeholder_detected AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brief_placeholder_detected';

CREATE OR REPLACE VIEW v_kpi_brief_length_median AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brief_length_median';

CREATE OR REPLACE VIEW v_kpi_claims_flagged_in_briefs AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'claims_flagged_in_briefs';

CREATE OR REPLACE VIEW v_kpi_claims_flagged_in_deliverables AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'claims_flagged_in_deliverables';

CREATE OR REPLACE VIEW v_kpi_disputes_about_quality AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'disputes_about_quality';

CREATE OR REPLACE VIEW v_kpi_approved_assets AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM approved_assets;

CREATE OR REPLACE VIEW v_kpi_approved_assets_per_completed_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approved_assets_per_completed_campaign';

CREATE OR REPLACE VIEW v_kpi_asset_delivery_completeness AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'asset_delivery_completeness';

CREATE OR REPLACE VIEW v_kpi_recurring_cycle_approval_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'recurring_cycle_approval_rate';

CREATE OR REPLACE VIEW v_kpi_creator_quality_trend AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_quality_trend';

CREATE OR REPLACE VIEW v_kpi_portfolio_permission_granted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'portfolio_permission_granted';

CREATE OR REPLACE VIEW v_kpi_assets_with_captions_or_on_screen_text AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_with_captions_or_on_screen_text';

CREATE OR REPLACE VIEW v_kpi_60_day_repeat_rate AS
WITH cohorts AS (
  SELECT workspace_id, COUNT(*) FILTER (WHERE published_at IS NOT NULL) AS pub_cnt
  FROM campaigns GROUP BY workspace_id
)
SELECT CURRENT_DATE AS metric_date,
       CASE WHEN COUNT(*) FILTER (WHERE pub_cnt >= 1) = 0 THEN NULL
            ELSE ROUND((COUNT(*) FILTER (WHERE pub_cnt >= 2))::NUMERIC * 100 / COUNT(*) FILTER (WHERE pub_cnt >= 1), 4) END AS value,
       (COUNT(*) FILTER (WHERE pub_cnt >= 2))::NUMERIC(18,4) AS numerator,
       (COUNT(*) FILTER (WHERE pub_cnt >= 1))::NUMERIC(18,4) AS denominator,
       (COUNT(*) FILTER (WHERE pub_cnt >= 1))::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM cohorts;

CREATE OR REPLACE VIEW v_kpi_repeat_brand_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'repeat_brand_rate';

CREATE OR REPLACE VIEW v_kpi_median_days_between_campaigns AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_days_between_campaigns';

CREATE OR REPLACE VIEW v_kpi_second_campaign_within_30_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'second_campaign_within_30_days';

CREATE OR REPLACE VIEW v_kpi_brand_90_day_retention AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_90_day_retention';

CREATE OR REPLACE VIEW v_kpi_brand_180_day_retention AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_180_day_retention';

CREATE OR REPLACE VIEW v_kpi_brand_churn AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_churn';

CREATE OR REPLACE VIEW v_kpi_campaigns_per_brand_per_quarter AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'campaigns_per_brand_per_quarter';

CREATE OR REPLACE VIEW v_kpi_revenue_per_brand AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revenue_per_brand';

CREATE OR REPLACE VIEW v_kpi_revenue_per_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revenue_per_campaign';

CREATE OR REPLACE VIEW v_kpi_revenue_per_job AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revenue_per_job';

CREATE OR REPLACE VIEW v_kpi_gmv_per_brand AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'gmv_per_brand';

CREATE OR REPLACE VIEW v_kpi_brand_lifetime_gmv AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_lifetime_gmv';

CREATE OR REPLACE VIEW v_kpi_brand_lifetime_revenue AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_lifetime_revenue';

CREATE OR REPLACE VIEW v_kpi_take_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'take_rate';

CREATE OR REPLACE VIEW v_kpi_commission_take_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'commission_take_rate';

CREATE OR REPLACE VIEW v_kpi_brand_fee_share_of_revenue AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_fee_share_of_revenue';

CREATE OR REPLACE VIEW v_kpi_stripe_fees_as_share_of_revenue AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'stripe_fees_as_share_of_revenue';

CREATE OR REPLACE VIEW v_kpi_stripe_fees_per_job AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'stripe_fees_per_job';

CREATE OR REPLACE VIEW v_kpi_contribution_per_job AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'contribution_per_job';

CREATE OR REPLACE VIEW v_kpi_contribution_margin AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'contribution_margin';

CREATE OR REPLACE VIEW v_kpi_shipping_cost_absorbed_by_dynamisia AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_cost_absorbed_by_dynamisia';

CREATE OR REPLACE VIEW v_kpi_refunds_as_share_of_gmv AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'refunds_as_share_of_gmv';

CREATE OR REPLACE VIEW v_kpi_chargeback_losses_as_share_of_revenue AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'chargeback_losses_as_share_of_revenue';

CREATE OR REPLACE VIEW v_kpi_average_order_value AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'average_order_value';

CREATE OR REPLACE VIEW v_kpi_budget_growth_for_returning_brands AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'budget_growth_for_returning_brands';

CREATE OR REPLACE VIEW v_kpi_slots_growth_for_returning_brands AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'slots_growth_for_returning_brands';

CREATE OR REPLACE VIEW v_kpi_creator_60_day_repeat_work AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_60_day_repeat_work';

CREATE OR REPLACE VIEW v_kpi_creator_retention_90_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_retention_90_days';

CREATE OR REPLACE VIEW v_kpi_creator_earnings_per_active_month AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_earnings_per_active_month';

CREATE OR REPLACE VIEW v_kpi_creator_lifetime_earnings AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_lifetime_earnings';

CREATE OR REPLACE VIEW v_kpi_brand_creator_rehire_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_creator_rehire_rate';

CREATE OR REPLACE VIEW v_kpi_cohort_gmv_by_signup_month AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'cohort_gmv_by_signup_month';

CREATE OR REPLACE VIEW v_kpi_cohort_revenue_by_signup_month AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'cohort_revenue_by_signup_month';

CREATE OR REPLACE VIEW v_kpi_payback_on_acquisition AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'payback_on_acquisition';

CREATE OR REPLACE VIEW v_kpi_brand_acquisition_cost AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_acquisition_cost';

CREATE OR REPLACE VIEW v_kpi_creator_acquisition_cost AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_acquisition_cost';

CREATE OR REPLACE VIEW v_kpi_managed_fund_balances_held AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'managed_fund_balances_held';

CREATE OR REPLACE VIEW v_kpi_managed_fund_utilisation AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'managed_fund_utilisation';

CREATE OR REPLACE VIEW v_kpi_agency_share_of_gmv AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'agency_share_of_gmv';

CREATE OR REPLACE VIEW v_kpi_recurring_share_of_gmv AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'recurring_share_of_gmv';

CREATE OR REPLACE VIEW v_kpi_usage_rights_fee_share_of_creator_earnings AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'usage_rights_fee_share_of_creator_earnings';

CREATE OR REPLACE VIEW v_kpi_revenue_concentration AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revenue_concentration';

CREATE OR REPLACE VIEW v_kpi_gross_revenue_run_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'gross_revenue_run_rate';

CREATE OR REPLACE VIEW v_kpi_forecast_commission_on_in_flight_jobs AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'forecast_commission_on_in_flight_jobs';

CREATE OR REPLACE VIEW v_kpi_pilot_exit_readiness AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'pilot_exit_readiness';

CREATE OR REPLACE VIEW v_kpi_median_time_to_staff_match AS
WITH diffs AS (
  SELECT EXTRACT(EPOCH FROM (md.created_at - c.published_at)) / 3600.0 AS hrs
  FROM matching_decisions md JOIN campaigns c ON c.id = md.campaign_id
  WHERE md.decision = 'approve' AND c.published_at IS NOT NULL AND md.undone_at IS NULL
)
SELECT CURRENT_DATE AS metric_date,
       (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY hrs))::NUMERIC(18,4) AS value,
       (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY hrs))::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM diffs;

CREATE OR REPLACE VIEW v_kpi_median_time_to_confirmed_match AS
WITH diffs AS (
  SELECT EXTRACT(EPOCH FROM (j.confirmed_at - c.published_at)) / 3600.0 AS hrs
  FROM jobs j JOIN campaigns c ON c.id = j.campaign_id
  WHERE j.confirmed_at IS NOT NULL AND c.published_at IS NOT NULL
)
SELECT CURRENT_DATE AS metric_date,
       (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY hrs))::NUMERIC(18,4) AS value,
       (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY hrs))::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM diffs;

CREATE OR REPLACE VIEW v_kpi_average_time_to_match AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'average_time_to_match';

CREATE OR REPLACE VIEW v_kpi_p90_time_to_confirmed_match AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'p90_time_to_confirmed_match';

CREATE OR REPLACE VIEW v_kpi_time_from_staff_approval_to_brand_selection AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'time_from_staff_approval_to_brand_selection';

CREATE OR REPLACE VIEW v_kpi_time_from_selection_to_creator_confirmation AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'time_from_selection_to_creator_confirmation';

CREATE OR REPLACE VIEW v_kpi_confirmation_within_72_h AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'confirmation_within_72_h';

CREATE OR REPLACE VIEW v_kpi_creator_acceptance_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_acceptance_rate';

CREATE OR REPLACE VIEW v_kpi_selections_declined_by_the_creator AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'selections_declined_by_the_creator';

CREATE OR REPLACE VIEW v_kpi_selections_expired AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'selections_expired';

CREATE OR REPLACE VIEW v_kpi_brand_selection_rate_of_approved_applicants AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_selection_rate_of_approved_applicants';

CREATE OR REPLACE VIEW v_kpi_approved_applications_never_reviewed_by_the_brand AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approved_applications_never_reviewed_by_the_brand';

CREATE OR REPLACE VIEW v_kpi_managed_shortlist_conversion AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'managed_shortlist_conversion';

CREATE OR REPLACE VIEW v_kpi_managed_shortlist_picks_per_shortlist AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'managed_shortlist_picks_per_shortlist';

CREATE OR REPLACE VIEW v_kpi_managed_vs_open_fill_time_gap AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'managed_vs_open_fill_time_gap';

CREATE OR REPLACE VIEW v_kpi_fit_label_shown_on_matches AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'fit_label_shown_on_matches';

CREATE OR REPLACE VIEW v_kpi_decline_reasons_distribution AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'decline_reasons_distribution';

CREATE OR REPLACE VIEW v_kpi_hard_filter_fail_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'hard_filter_fail_rate';

CREATE OR REPLACE VIEW v_kpi_matches_blocked_profile_not_reviewed AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'matches_blocked_profile_not_reviewed';

CREATE OR REPLACE VIEW v_kpi_matches_blocked_rights_fee_to_agree AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'matches_blocked_rights_fee_to_agree';

CREATE OR REPLACE VIEW v_kpi_matches_blocked_rights_fee_over_budget AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'matches_blocked_rights_fee_over_budget';

CREATE OR REPLACE VIEW v_kpi_matches_with_a_usage_rights_fee AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'matches_with_a_usage_rights_fee';

CREATE OR REPLACE VIEW v_kpi_usage_rights_fee_added_on_top_share AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'usage_rights_fee_added_on_top_share';

CREATE OR REPLACE VIEW v_kpi_median_usage_rights_fee_per_job AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_usage_rights_fee_per_job';

CREATE OR REPLACE VIEW v_kpi_usage_rights_fee_as_share_of_budget AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'usage_rights_fee_as_share_of_budget';

CREATE OR REPLACE VIEW v_kpi_rights_fee_re_acceptances AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'rights_fee_re_acceptances';

CREATE OR REPLACE VIEW v_kpi_language_match_on_confirmed_jobs AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'language_match_on_confirmed_jobs';

CREATE OR REPLACE VIEW v_kpi_location_match_on_confirmed_jobs AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'location_match_on_confirmed_jobs';

CREATE OR REPLACE VIEW v_kpi_format_capability_match AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'format_capability_match';

CREATE OR REPLACE VIEW v_kpi_turnaround_fit AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'turnaround_fit';

CREATE OR REPLACE VIEW v_kpi_budget_fit AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'budget_fit';

CREATE OR REPLACE VIEW v_kpi_first_time_creators_matched AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'first_time_creators_matched';

CREATE OR REPLACE VIEW v_kpi_repeat_creator_brand_pairs AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'repeat_creator_brand_pairs';

CREATE OR REPLACE VIEW v_kpi_creators_applying_to_5_or_more_campaigns_without_a_selection AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_applying_to_5_or_more_campaigns_without_a_selection';

CREATE OR REPLACE VIEW v_kpi_applications_per_creator AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'applications_per_creator';

CREATE OR REPLACE VIEW v_kpi_proposal_length_median AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'proposal_length_median';

CREATE OR REPLACE VIEW v_kpi_applications_with_portfolio_match AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'applications_with_portfolio_match';

CREATE OR REPLACE VIEW v_kpi_brand_invitations_sent_per_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_invitations_sent_per_campaign';

CREATE OR REPLACE VIEW v_kpi_brand_invitations_declined_by_staff AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_invitations_declined_by_staff';

CREATE OR REPLACE VIEW v_kpi_staff_invitations_on_the_brand_s_behalf AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'staff_invitations_on_the_brand_s_behalf';

CREATE OR REPLACE VIEW v_kpi_manual_matches_recorded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'manual_matches_recorded';

CREATE OR REPLACE VIEW v_kpi_match_quality_approved_without_revision AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'match_quality_approved_without_revision';

CREATE OR REPLACE VIEW v_kpi_match_quality_dispute_rate_by_origin AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'match_quality_dispute_rate_by_origin';

CREATE OR REPLACE VIEW v_kpi_matching_learning_records AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'matching_learning_records';

CREATE OR REPLACE VIEW v_kpi_niche_equivalences_used AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'niche_equivalences_used';

CREATE OR REPLACE VIEW v_kpi_match_score_coverage AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'match_score_coverage';

CREATE OR REPLACE VIEW v_kpi_match_score_to_selection_correlation AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'match_score_to_selection_correlation';

CREATE OR REPLACE VIEW v_kpi_ask_dynamisia_threads_before_confirmation AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'ask_dynamisia_threads_before_confirmation';

CREATE OR REPLACE VIEW v_kpi_brief_completion_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brief_completion_rate';

CREATE OR REPLACE VIEW v_kpi_registered_brands AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'registered_brands';

CREATE OR REPLACE VIEW v_kpi_brands_active_in_last_90_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_active_in_last_90_days';

CREATE OR REPLACE VIEW v_kpi_new_brand_workspaces AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM workspaces WHERE deleted_at IS NULL;

CREATE OR REPLACE VIEW v_kpi_agency_workspaces AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'agency_workspaces';

CREATE OR REPLACE VIEW v_kpi_client_workspaces_per_agency AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'client_workspaces_per_agency';

CREATE OR REPLACE VIEW v_kpi_brand_onboarding_completion AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_onboarding_completion';

CREATE OR REPLACE VIEW v_kpi_brand_profile_completion AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_profile_completion';

CREATE OR REPLACE VIEW v_kpi_median_profile_items_done AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_profile_items_done';

CREATE OR REPLACE VIEW v_kpi_brands_with_a_smart_objective AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_with_a_smart_objective';

CREATE OR REPLACE VIEW v_kpi_objectives_with_initiatives AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'objectives_with_initiatives';

CREATE OR REPLACE VIEW v_kpi_campaigns_created_from_an_initiative AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'campaigns_created_from_an_initiative';

CREATE OR REPLACE VIEW v_kpi_brand_signup_to_campaign_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_signup_to_campaign_rate';

CREATE OR REPLACE VIEW v_kpi_median_days_to_first_published_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_days_to_first_published_campaign';

CREATE OR REPLACE VIEW v_kpi_brands_with_a_draft_never_published AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_with_a_draft_never_published';

CREATE OR REPLACE VIEW v_kpi_draft_campaigns_open AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'draft_campaigns_open';

CREATE OR REPLACE VIEW v_kpi_draft_abandonment_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'draft_abandonment_rate';

CREATE OR REPLACE VIEW v_kpi_wizard_completion_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'wizard_completion_rate';

CREATE OR REPLACE VIEW v_kpi_campaigns_per_active_brand AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'campaigns_per_active_brand';

CREATE OR REPLACE VIEW v_kpi_brands_with_2_or_more_campaigns AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_with_2_or_more_campaigns';

CREATE OR REPLACE VIEW v_kpi_brand_team_size_median AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_team_size_median';

CREATE OR REPLACE VIEW v_kpi_workspaces_with_more_than_one_member AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'workspaces_with_more_than_one_member';

CREATE OR REPLACE VIEW v_kpi_invites_to_teammates_accepted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'invites_to_teammates_accepted';

CREATE OR REPLACE VIEW v_kpi_brand_industry_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_industry_mix';

CREATE OR REPLACE VIEW v_kpi_brand_company_stage_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_company_stage_mix';

CREATE OR REPLACE VIEW v_kpi_brand_country_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_country_mix';

CREATE OR REPLACE VIEW v_kpi_brand_currency_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_currency_mix';

CREATE OR REPLACE VIEW v_kpi_campaign_objective_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'campaign_objective_mix';

CREATE OR REPLACE VIEW v_kpi_content_format_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'content_format_mix';

CREATE OR REPLACE VIEW v_kpi_platform_format_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'platform_format_mix';

CREATE OR REPLACE VIEW v_kpi_raw_footage_requested AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'raw_footage_requested';

CREATE OR REPLACE VIEW v_kpi_shipping_campaigns_share AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_campaigns_share';

CREATE OR REPLACE VIEW v_kpi_usage_rights_selection_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'usage_rights_selection_mix';

CREATE OR REPLACE VIEW v_kpi_paid_social_rights_requested AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'paid_social_rights_requested';

CREATE OR REPLACE VIEW v_kpi_perpetual_rights_requested AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'perpetual_rights_requested';

CREATE OR REPLACE VIEW v_kpi_exclusivity_requested AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'exclusivity_requested';

CREATE OR REPLACE VIEW v_kpi_revision_rounds_configured AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_rounds_configured';

CREATE OR REPLACE VIEW v_kpi_median_video_length_requested AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_video_length_requested';

CREATE OR REPLACE VIEW v_kpi_assets_per_creator_median AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_per_creator_median';

CREATE OR REPLACE VIEW v_kpi_recurring_campaigns_share AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'recurring_campaigns_share';

CREATE OR REPLACE VIEW v_kpi_campaign_visibility_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'campaign_visibility_mix';

CREATE OR REPLACE VIEW v_kpi_brands_using_the_brief_qualifier AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_using_the_brief_qualifier';

CREATE OR REPLACE VIEW v_kpi_qualifier_hand_off_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'qualifier_hand_off_rate';

CREATE OR REPLACE VIEW v_kpi_brands_with_a_payment_method_saved AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_with_a_payment_method_saved';

CREATE OR REPLACE VIEW v_kpi_brands_with_an_unpaid_funding_request_over_7_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_with_an_unpaid_funding_request_over_7_days';

CREATE OR REPLACE VIEW v_kpi_brand_nps AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_nps';

CREATE OR REPLACE VIEW v_kpi_brands_flagged_by_staff AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_flagged_by_staff';

CREATE OR REPLACE VIEW v_kpi_account_manager_coverage AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'account_manager_coverage';

CREATE OR REPLACE VIEW v_kpi_creator_first_version_approval_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_first_version_approval_rate';

CREATE OR REPLACE VIEW v_kpi_creator_selection_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_selection_rate';

CREATE OR REPLACE VIEW v_kpi_creator_average_turnaround AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_average_turnaround';

CREATE OR REPLACE VIEW v_kpi_profile_views_by_brands AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'profile_views_by_brands';

CREATE OR REPLACE VIEW v_kpi_times_shortlisted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'times_shortlisted';

CREATE OR REPLACE VIEW v_kpi_creator_earnings_on_the_way AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_earnings_on_the_way';

CREATE OR REPLACE VIEW v_kpi_creator_sign_ups AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_sign_ups';

CREATE OR REPLACE VIEW v_kpi_approved_creators AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM creator_profiles WHERE verification_status = 'approved';

CREATE OR REPLACE VIEW v_kpi_creators_pending_review AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM creator_profiles WHERE verification_status = 'pending_review';

CREATE OR REPLACE VIEW v_kpi_median_time_to_creator_review AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_time_to_creator_review';

CREATE OR REPLACE VIEW v_kpi_creator_approval_rate_at_review AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_approval_rate_at_review';

CREATE OR REPLACE VIEW v_kpi_changes_requested_at_review AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'changes_requested_at_review';

CREATE OR REPLACE VIEW v_kpi_creator_rejection_rate_at_review AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_rejection_rate_at_review';

CREATE OR REPLACE VIEW v_kpi_resubmissions_approved AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'resubmissions_approved';

CREATE OR REPLACE VIEW v_kpi_creator_onboarding_completion AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_onboarding_completion';

CREATE OR REPLACE VIEW v_kpi_median_onboarding_duration AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_onboarding_duration';

CREATE OR REPLACE VIEW v_kpi_portfolio_samples_per_approved_creator AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'portfolio_samples_per_approved_creator';

CREATE OR REPLACE VIEW v_kpi_creators_with_3_or_more_samples AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_with_3_or_more_samples';

CREATE OR REPLACE VIEW v_kpi_creators_offering_raw_footage AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_offering_raw_footage';

CREATE OR REPLACE VIEW v_kpi_creators_with_saas_or_app_demo_experience AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_with_saas_or_app_demo_experience';

CREATE OR REPLACE VIEW v_kpi_creators_with_physical_product_experience AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_with_physical_product_experience';

CREATE OR REPLACE VIEW v_kpi_creator_language_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_language_mix';

CREATE OR REPLACE VIEW v_kpi_creator_country_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_country_mix';

CREATE OR REPLACE VIEW v_kpi_creator_niche_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_niche_mix';

CREATE OR REPLACE VIEW v_kpi_creator_format_capability_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_format_capability_mix';

CREATE OR REPLACE VIEW v_kpi_creator_skill_level_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_skill_level_mix';

CREATE OR REPLACE VIEW v_kpi_median_starting_fee AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_starting_fee';

CREATE OR REPLACE VIEW v_kpi_median_turnaround_offered AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_turnaround_offered';

CREATE OR REPLACE VIEW v_kpi_creators_offering_each_usage_right AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_offering_each_usage_right';

CREATE OR REPLACE VIEW v_kpi_creators_with_fee_included_in_budget AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_with_fee_included_in_budget';

CREATE OR REPLACE VIEW v_kpi_creators_missing_a_rights_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_missing_a_rights_rate';

CREATE OR REPLACE VIEW v_kpi_payout_ready_creators AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'payout_ready_creators';

CREATE OR REPLACE VIEW v_kpi_creators_on_manual_bank_payouts AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_on_manual_bank_payouts';

CREATE OR REPLACE VIEW v_kpi_bank_details_waiting_for_verification AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'bank_details_waiting_for_verification';

CREATE OR REPLACE VIEW v_kpi_creators_with_first_application AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_with_first_application';

CREATE OR REPLACE VIEW v_kpi_median_days_to_first_application AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_days_to_first_application';

CREATE OR REPLACE VIEW v_kpi_creators_with_first_selection AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_with_first_selection';

CREATE OR REPLACE VIEW v_kpi_creators_with_first_payout AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_with_first_payout';

CREATE OR REPLACE VIEW v_kpi_median_days_to_first_payout AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_days_to_first_payout';

CREATE OR REPLACE VIEW v_kpi_creator_approval_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_approval_rate';

CREATE OR REPLACE VIEW v_kpi_creator_revision_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_revision_rate';

CREATE OR REPLACE VIEW v_kpi_creator_on_time_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_on_time_rate';

CREATE OR REPLACE VIEW v_kpi_completed_jobs_per_creator AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'completed_jobs_per_creator';

CREATE OR REPLACE VIEW v_kpi_top_decile_creator_share_of_jobs AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'top_decile_creator_share_of_jobs';

CREATE OR REPLACE VIEW v_kpi_creator_earnings_median AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_earnings_median';

CREATE OR REPLACE VIEW v_kpi_creator_earnings_total AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_earnings_total';

CREATE OR REPLACE VIEW v_kpi_creators_suspended_or_restricted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_suspended_or_restricted';

CREATE OR REPLACE VIEW v_kpi_creators_with_an_under_18_hold AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creators_with_an_under_18_hold';

CREATE OR REPLACE VIEW v_kpi_creator_churn AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_churn';

CREATE OR REPLACE VIEW v_kpi_creator_nps AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_nps';

CREATE OR REPLACE VIEW v_kpi_content_ready_to_use AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'content_ready_to_use';

CREATE OR REPLACE VIEW v_kpi_assets_awaiting_brand_review AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_awaiting_brand_review';

CREATE OR REPLACE VIEW v_kpi_average_turnaround AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'average_turnaround';

CREATE OR REPLACE VIEW v_kpi_median_turnaround AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_turnaround';

CREATE OR REPLACE VIEW v_kpi_p90_turnaround AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'p90_turnaround';

CREATE OR REPLACE VIEW v_kpi_on_time_delivery AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'on_time_delivery';

CREATE OR REPLACE VIEW v_kpi_late_deliveries AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'late_deliveries';

CREATE OR REPLACE VIEW v_kpi_median_lateness AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_lateness';

CREATE OR REPLACE VIEW v_kpi_delivery_overdue_now AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'delivery_overdue_now';

CREATE OR REPLACE VIEW v_kpi_jobs_at_deadline_risk AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'jobs_at_deadline_risk';

CREATE OR REPLACE VIEW v_kpi_deadline_extensions AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'deadline_extensions';

CREATE OR REPLACE VIEW v_kpi_median_extension_length AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_extension_length';

CREATE OR REPLACE VIEW v_kpi_deadline_pauses AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'deadline_pauses';

CREATE OR REPLACE VIEW v_kpi_production_within_48_hours AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'production_within_48_hours';

CREATE OR REPLACE VIEW v_kpi_production_within_7_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'production_within_7_days';

CREATE OR REPLACE VIEW v_kpi_revision_turnaround AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_turnaround';

CREATE OR REPLACE VIEW v_kpi_revision_delivered_within_72_h AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'revision_delivered_within_72_h';

CREATE OR REPLACE VIEW v_kpi_brand_review_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_review_time';

CREATE OR REPLACE VIEW v_kpi_brand_reviews_within_72_h AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_reviews_within_72_h';

CREATE OR REPLACE VIEW v_kpi_review_window_ended_without_a_decision AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'review_window_ended_without_a_decision';

CREATE OR REPLACE VIEW v_kpi_review_escalations_open AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'review_escalations_open';

CREATE OR REPLACE VIEW v_kpi_review_window_extended_once AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'review_window_extended_once';

CREATE OR REPLACE VIEW v_kpi_final_third_funding_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'final_third_funding_time';

CREATE OR REPLACE VIEW v_kpi_final_third_waiting_now AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'final_third_waiting_now';

CREATE OR REPLACE VIEW v_kpi_final_third_unfunded_after_72_h AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'final_third_unfunded_after_72_h';

CREATE OR REPLACE VIEW v_kpi_approval_to_release_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approval_to_release_time';

CREATE OR REPLACE VIEW v_kpi_releases_blocked AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'releases_blocked';

CREATE OR REPLACE VIEW v_kpi_2_3_funding_time_after_confirmation AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = '2_3_funding_time_after_confirmation';

CREATE OR REPLACE VIEW v_kpi_2_3_funding_overdue AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = '2_3_funding_overdue';

CREATE OR REPLACE VIEW v_kpi_time_from_publish_to_production_start AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'time_from_publish_to_production_start';

CREATE OR REPLACE VIEW v_kpi_end_to_end_campaign_cycle_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'end_to_end_campaign_cycle_time';

CREATE OR REPLACE VIEW v_kpi_end_to_end_job_cycle_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'end_to_end_job_cycle_time';

CREATE OR REPLACE VIEW v_kpi_shipping_quote_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_quote_time';

CREATE OR REPLACE VIEW v_kpi_ship_after_funding_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'ship_after_funding_time';

CREATE OR REPLACE VIEW v_kpi_transit_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'transit_time';

CREATE OR REPLACE VIEW v_kpi_shipping_incidents AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_incidents';

CREATE OR REPLACE VIEW v_kpi_shipping_incident_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_incident_mix';

CREATE OR REPLACE VIEW v_kpi_replacement_shipments AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'replacement_shipments';

CREATE OR REPLACE VIEW v_kpi_shipping_quote_vs_actual_difference AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_quote_vs_actual_difference';

CREATE OR REPLACE VIEW v_kpi_shipping_adjustments_unpaid_after_7_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_adjustments_unpaid_after_7_days';

CREATE OR REPLACE VIEW v_kpi_pre_check_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'pre_check_time';

CREATE OR REPLACE VIEW v_kpi_pre_check_within_4_working_hours AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'pre_check_within_4_working_hours';

CREATE OR REPLACE VIEW v_kpi_moderation_queue_size AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'moderation_queue_size';

CREATE OR REPLACE VIEW v_kpi_jobs_cancelled_during_production AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'jobs_cancelled_during_production';

CREATE OR REPLACE VIEW v_kpi_creator_no_shows AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_no_shows';

CREATE OR REPLACE VIEW v_kpi_recurring_cycle_on_time_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'recurring_cycle_on_time_rate';

CREATE OR REPLACE VIEW v_kpi_sla_breaches_per_week AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'sla_breaches_per_week';

CREATE OR REPLACE VIEW v_kpi_open_staff_tasks_overdue AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'open_staff_tasks_overdue';

CREATE OR REPLACE VIEW v_kpi_total_campaign_value AS
SELECT CURRENT_DATE AS metric_date, COALESCE(SUM(budget_minor), 0)::NUMERIC(18,4) AS value,
       COALESCE(SUM(budget_minor), 0)::NUMERIC(18,4) AS numerator, 1::NUMERIC(18,4) AS denominator,
       COUNT(*)::BIGINT AS sample_size, currency
FROM jobs WHERE production_started_at IS NOT NULL GROUP BY currency;

CREATE OR REPLACE VIEW v_kpi_gmv_by_currency AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'gmv_by_currency';

CREATE OR REPLACE VIEW v_kpi_payer_totals_collected AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'payer_totals_collected';

CREATE OR REPLACE VIEW v_kpi_brand_fees_collected AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_fees_collected';

CREATE OR REPLACE VIEW v_kpi_brand_fees_recognised AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_fees_recognised';

CREATE OR REPLACE VIEW v_kpi_brand_fees_deferred_now AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_fees_deferred_now';

CREATE OR REPLACE VIEW v_kpi_brand_fees_refunded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_fees_refunded';

CREATE OR REPLACE VIEW v_kpi_commission_recognised AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'commission_recognised';

CREATE OR REPLACE VIEW v_kpi_estimated_dynamisia_commission AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'estimated_dynamisia_commission';

CREATE OR REPLACE VIEW v_kpi_dynamisia_revenue AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dynamisia_revenue';

CREATE OR REPLACE VIEW v_kpi_creator_net_released AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_net_released';

CREATE OR REPLACE VIEW v_kpi_usage_rights_fees_released AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'usage_rights_fees_released';

CREATE OR REPLACE VIEW v_kpi_payer_funds_held_now AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'payer_funds_held_now';

CREATE OR REPLACE VIEW v_kpi_funds_held_per_active_job AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'funds_held_per_active_job';

CREATE OR REPLACE VIEW v_kpi_milestone_1_funded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'milestone_1_funded';

CREATE OR REPLACE VIEW v_kpi_milestone_2_funded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'milestone_2_funded';

CREATE OR REPLACE VIEW v_kpi_milestone_3_funded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'milestone_3_funded';

CREATE OR REPLACE VIEW v_kpi_add_on_usage_rights_fees_funded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'add_on_usage_rights_fees_funded';

CREATE OR REPLACE VIEW v_kpi_shipping_prepaid_collected AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_prepaid_collected';

CREATE OR REPLACE VIEW v_kpi_shipping_adjustments_collected AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_adjustments_collected';

CREATE OR REPLACE VIEW v_kpi_shipping_adjustments_refunded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_adjustments_refunded';

CREATE OR REPLACE VIEW v_kpi_carrier_costs_paid AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'carrier_costs_paid';

CREATE OR REPLACE VIEW v_kpi_shipping_prepaid_balance AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shipping_prepaid_balance';

CREATE OR REPLACE VIEW v_kpi_funding_success_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'funding_success_rate';

CREATE OR REPLACE VIEW v_kpi_funding_failure_reason_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'funding_failure_reason_mix';

CREATE OR REPLACE VIEW v_kpi_payments_needing_authentication AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'payments_needing_authentication';

CREATE OR REPLACE VIEW v_kpi_payment_method_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'payment_method_mix';

CREATE OR REPLACE VIEW v_kpi_funding_requests_open AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'funding_requests_open';

CREATE OR REPLACE VIEW v_kpi_median_time_to_pay_a_funding_request AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_time_to_pay_a_funding_request';

CREATE OR REPLACE VIEW v_kpi_refunds_decided AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'refunds_decided';

CREATE OR REPLACE VIEW v_kpi_refunds_settled AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'refunds_settled';

CREATE OR REPLACE VIEW v_kpi_refunds_pending AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'refunds_pending';

CREATE OR REPLACE VIEW v_kpi_median_refund_settlement_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_refund_settlement_time';

CREATE OR REPLACE VIEW v_kpi_refund_count_by_cause AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'refund_count_by_cause';

CREATE OR REPLACE VIEW v_kpi_settlements_from_disputes AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'settlements_from_disputes';

CREATE OR REPLACE VIEW v_kpi_stripe_transfers_created AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'stripe_transfers_created';

CREATE OR REPLACE VIEW v_kpi_stripe_transfer_failure_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'stripe_transfer_failure_rate';

CREATE OR REPLACE VIEW v_kpi_transfers_retried AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'transfers_retried';

CREATE OR REPLACE VIEW v_kpi_manual_payouts_pending AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'manual_payouts_pending';

CREATE OR REPLACE VIEW v_kpi_manual_payouts_within_5_working_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'manual_payouts_within_5_working_days';

CREATE OR REPLACE VIEW v_kpi_manual_payout_bank_fees AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'manual_payout_bank_fees';

CREATE OR REPLACE VIEW v_kpi_fx_differences_on_manual_payouts AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'fx_differences_on_manual_payouts';

CREATE OR REPLACE VIEW v_kpi_stripe_fees_absorbed AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'stripe_fees_absorbed';

CREATE OR REPLACE VIEW v_kpi_stripe_balance_moved_to_bank AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'stripe_balance_moved_to_bank';

CREATE OR REPLACE VIEW v_kpi_chargebacks_opened AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'chargebacks_opened';

CREATE OR REPLACE VIEW v_kpi_chargebacks_won AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'chargebacks_won';

CREATE OR REPLACE VIEW v_kpi_chargeback_losses AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'chargeback_losses';

CREATE OR REPLACE VIEW v_kpi_two_person_approvals_pending AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'two_person_approvals_pending';

CREATE OR REPLACE VIEW v_kpi_median_second_approval_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_second_approval_time';

CREATE OR REPLACE VIEW v_kpi_financial_reconciliation AS
WITH latest AS (
  SELECT discrepancy_count FROM reconciliation_runs ORDER BY started_at DESC LIMIT 1
)
SELECT CURRENT_DATE AS metric_date, COALESCE(MAX(discrepancy_count), 0)::NUMERIC(18,4) AS value,
       COALESCE(MAX(discrepancy_count), 0)::NUMERIC(18,4) AS numerator, 1::NUMERIC(18,4) AS denominator,
       COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM latest;

CREATE OR REPLACE VIEW v_kpi_reconciliation_failures_by_check AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'reconciliation_failures_by_check';

CREATE OR REPLACE VIEW v_kpi_ledger_groups_unbalanced AS
WITH deltas AS (
  SELECT entry_group_id, currency, SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE -amount_minor END) AS delta
  FROM ledger_entries GROUP BY entry_group_id, currency HAVING SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE -amount_minor END) <> 0
)
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM deltas;

CREATE OR REPLACE VIEW v_kpi_ledger_corrections AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'ledger_corrections';

CREATE OR REPLACE VIEW v_kpi_invoices_issued AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'invoices_issued';

CREATE OR REPLACE VIEW v_kpi_credit_notes_issued AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'credit_notes_issued';

CREATE OR REPLACE VIEW v_kpi_tax_on_dynamisia_fees AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'tax_on_dynamisia_fees';

CREATE OR REPLACE VIEW v_kpi_published_assets AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'published_assets';

CREATE OR REPLACE VIEW v_kpi_publications_logged AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM asset_publications;

CREATE OR REPLACE VIEW v_kpi_results_reporting_rate AS
WITH due AS (
  SELECT ap.id, EXISTS(
    SELECT 1 FROM asset_results ar WHERE ar.publication_id = ap.id AND ar.as_of_date >= ap.published_at + INTERVAL '7 days'
  ) AS reported
  FROM asset_publications ap WHERE ap.published_at <= CURRENT_DATE - INTERVAL '7 days'
)
SELECT CURRENT_DATE AS metric_date,
       CASE WHEN COUNT(*) = 0 THEN NULL ELSE ROUND((COUNT(*) FILTER (WHERE reported))::NUMERIC * 100 / COUNT(*), 4) END AS value,
       (COUNT(*) FILTER (WHERE reported))::NUMERIC(18,4) AS numerator,
       COUNT(*)::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM due;

CREATE OR REPLACE VIEW v_kpi_results_reporting_rate_2 AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'results_reporting_rate_2';

CREATE OR REPLACE VIEW v_kpi_median_views_per_organic_post AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_views_per_organic_post';

CREATE OR REPLACE VIEW v_kpi_median_3_second_view_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_3_second_view_rate';

CREATE OR REPLACE VIEW v_kpi_median_completion_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_completion_rate';

CREATE OR REPLACE VIEW v_kpi_median_average_watch_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_average_watch_time';

CREATE OR REPLACE VIEW v_kpi_median_engagement_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_engagement_rate';

CREATE OR REPLACE VIEW v_kpi_shares_per_1_000_views AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shares_per_1_000_views';

CREATE OR REPLACE VIEW v_kpi_saves_per_1_000_views AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'saves_per_1_000_views';

CREATE OR REPLACE VIEW v_kpi_median_paid_ctr AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_paid_ctr';

CREATE OR REPLACE VIEW v_kpi_median_cpm AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_cpm';

CREATE OR REPLACE VIEW v_kpi_median_cost_per_click AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_cost_per_click';

CREATE OR REPLACE VIEW v_kpi_median_cpa AS
WITH cpa AS (
  SELECT (spend_minor::NUMERIC / conversions) / 100.0 AS cpa_val, currency
  FROM asset_results WHERE spend_minor IS NOT NULL AND conversions IS NOT NULL AND conversions > 0
)
SELECT CURRENT_DATE AS metric_date,
       (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY cpa_val))::NUMERIC(18,4) AS value,
       (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY cpa_val))::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, currency
FROM cpa GROUP BY currency;

CREATE OR REPLACE VIEW v_kpi_median_roas AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_roas';

CREATE OR REPLACE VIEW v_kpi_results_shared_with_creators AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'results_shared_with_creators';

CREATE OR REPLACE VIEW v_kpi_results_imported_by_csv AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'results_imported_by_csv';

CREATE OR REPLACE VIEW v_kpi_paid_placements_share AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'paid_placements_share';

CREATE OR REPLACE VIEW v_kpi_placements_outside_rights_blocked AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'placements_outside_rights_blocked';

CREATE OR REPLACE VIEW v_kpi_approved_assets_downloaded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'approved_assets_downloaded';

CREATE OR REPLACE VIEW v_kpi_median_time_to_first_download AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_time_to_first_download';

CREATE OR REPLACE VIEW v_kpi_assets_never_downloaded_after_30_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_never_downloaded_after_30_days';

CREATE OR REPLACE VIEW v_kpi_assets_library_size_per_brand AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_library_size_per_brand';

CREATE OR REPLACE VIEW v_kpi_brands_updating_objective_kpis AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brands_updating_objective_kpis';

CREATE OR REPLACE VIEW v_kpi_objectives_with_a_logged_kpi_value AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'objectives_with_a_logged_kpi_value';

CREATE OR REPLACE VIEW v_kpi_rights_expiring_in_30_days AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'rights_expiring_in_30_days';

CREATE OR REPLACE VIEW v_kpi_rights_expired AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'rights_expired';

CREATE OR REPLACE VIEW v_kpi_rights_extension_requests AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'rights_extension_requests';

CREATE OR REPLACE VIEW v_kpi_rights_extension_acceptance AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'rights_extension_acceptance';

CREATE OR REPLACE VIEW v_kpi_assets_with_paid_social_rights AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_with_paid_social_rights';

CREATE OR REPLACE VIEW v_kpi_assets_with_perpetual_rights AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_with_perpetual_rights';

CREATE OR REPLACE VIEW v_kpi_assets_with_raw_footage_rights AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'assets_with_raw_footage_rights';

CREATE OR REPLACE VIEW v_kpi_asset_formats_delivered_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'asset_formats_delivered_mix';

CREATE OR REPLACE VIEW v_kpi_usage_rights_agreements_signed AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'usage_rights_agreements_signed';

CREATE OR REPLACE VIEW v_kpi_content_takedown_requests AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'content_takedown_requests';

CREATE OR REPLACE VIEW v_kpi_sign_up_start_to_completion AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'sign_up_start_to_completion';

CREATE OR REPLACE VIEW v_kpi_sign_up_start_to_completion_2 AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'sign_up_start_to_completion_2';

CREATE OR REPLACE VIEW v_kpi_email_verification_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'email_verification_rate';

CREATE OR REPLACE VIEW v_kpi_email_verification_rate_2 AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'email_verification_rate_2';

CREATE OR REPLACE VIEW v_kpi_brand_onboarding_drop_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_onboarding_drop_off';

CREATE OR REPLACE VIEW v_kpi_creator_onboarding_drop_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_onboarding_drop_off';

CREATE OR REPLACE VIEW v_kpi_creator_onboarding_step_drop_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_onboarding_step_drop_off';

CREATE OR REPLACE VIEW v_kpi_brand_onboarding_step_drop_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_onboarding_step_drop_off';

CREATE OR REPLACE VIEW v_kpi_wizard_step_drop_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'wizard_step_drop_off';

CREATE OR REPLACE VIEW v_kpi_wizard_step_1_to_step_2 AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'wizard_step_1_to_step_2';

CREATE OR REPLACE VIEW v_kpi_wizard_brief_step_to_budget_step AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'wizard_brief_step_to_budget_step';

CREATE OR REPLACE VIEW v_kpi_wizard_budget_step_to_publish AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'wizard_budget_step_to_publish';

CREATE OR REPLACE VIEW v_kpi_publish_to_1_3_funding AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'publish_to_1_3_funding';

CREATE OR REPLACE VIEW v_kpi_funding_started_to_succeeded AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'funding_started_to_succeeded';

CREATE OR REPLACE VIEW v_kpi_checkout_abandonment AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'checkout_abandonment';

CREATE OR REPLACE VIEW v_kpi_qualifier_start_to_suggestion AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'qualifier_start_to_suggestion';

CREATE OR REPLACE VIEW v_kpi_qualifier_suggestion_to_hand_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'qualifier_suggestion_to_hand_off';

CREATE OR REPLACE VIEW v_kpi_qualifier_hand_off_to_publish AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'qualifier_hand_off_to_publish';

CREATE OR REPLACE VIEW v_kpi_brand_funnel_onboarding_to_first_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_funnel_onboarding_to_first_campaign';

CREATE OR REPLACE VIEW v_kpi_brand_funnel_first_campaign_to_first_approval AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_funnel_first_campaign_to_first_approval';

CREATE OR REPLACE VIEW v_kpi_brand_funnel_first_approval_to_repeat AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brand_funnel_first_approval_to_repeat';

CREATE OR REPLACE VIEW v_kpi_creator_funnel_sign_up_to_approved AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_funnel_sign_up_to_approved';

CREATE OR REPLACE VIEW v_kpi_creator_funnel_approved_to_first_application AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_funnel_approved_to_first_application';

CREATE OR REPLACE VIEW v_kpi_creator_funnel_first_application_to_first_selection AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_funnel_first_application_to_first_selection';

CREATE OR REPLACE VIEW v_kpi_creator_funnel_first_selection_to_first_payout AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_funnel_first_selection_to_first_payout';

CREATE OR REPLACE VIEW v_kpi_creator_application_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'creator_application_rate';

CREATE OR REPLACE VIEW v_kpi_opportunity_list_to_detail_view AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'opportunity_list_to_detail_view';

CREATE OR REPLACE VIEW v_kpi_application_started_to_submitted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'application_started_to_submitted';

CREATE OR REPLACE VIEW v_kpi_invitation_opened_to_accepted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'invitation_opened_to_accepted';

CREATE OR REPLACE VIEW v_kpi_selection_to_confirmation_drop_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'selection_to_confirmation_drop_off';

CREATE OR REPLACE VIEW v_kpi_confirmation_to_2_3_funding AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'confirmation_to_2_3_funding';

CREATE OR REPLACE VIEW v_kpi_production_start_to_submission AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'production_start_to_submission';

CREATE OR REPLACE VIEW v_kpi_submission_to_final_third_funding AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'submission_to_final_third_funding';

CREATE OR REPLACE VIEW v_kpi_final_third_to_approval AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'final_third_to_approval';

CREATE OR REPLACE VIEW v_kpi_upload_started_to_submitted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'upload_started_to_submitted';

CREATE OR REPLACE VIEW v_kpi_upload_failures AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'upload_failures';

CREATE OR REPLACE VIEW v_kpi_payout_setup_started_to_active AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'payout_setup_started_to_active';

CREATE OR REPLACE VIEW v_kpi_payout_setup_drop_off_by_step AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'payout_setup_drop_off_by_step';

CREATE OR REPLACE VIEW v_kpi_mobile_share_of_creator_sessions AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'mobile_share_of_creator_sessions';

CREATE OR REPLACE VIEW v_kpi_mobile_upload_completion AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'mobile_upload_completion';

CREATE OR REPLACE VIEW v_kpi_help_article_before_drop_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'help_article_before_drop_off';

CREATE OR REPLACE VIEW v_kpi_language_switch_before_drop_off AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'language_switch_before_drop_off';

CREATE OR REPLACE VIEW v_kpi_support_first_reply_within_24_h AS
WITH t AS (
  SELECT first_replied_at, first_reply_due_at FROM support_tickets WHERE first_reply_due_at <= now()
)
SELECT CURRENT_DATE AS metric_date,
       CASE WHEN COUNT(*) = 0 THEN NULL
            ELSE ROUND((COUNT(*) FILTER (WHERE first_replied_at IS NOT NULL AND first_replied_at <= first_reply_due_at))::NUMERIC * 100 / COUNT(*), 4) END AS value,
       (COUNT(*) FILTER (WHERE first_replied_at IS NOT NULL AND first_replied_at <= first_reply_due_at))::NUMERIC(18,4) AS numerator,
       COUNT(*)::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM t;

CREATE OR REPLACE VIEW v_kpi_tickets_created AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'tickets_created';

CREATE OR REPLACE VIEW v_kpi_tickets_per_active_user AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'tickets_per_active_user';

CREATE OR REPLACE VIEW v_kpi_median_first_reply_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_first_reply_time';

CREATE OR REPLACE VIEW v_kpi_median_resolution_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_resolution_time';

CREATE OR REPLACE VIEW v_kpi_tickets_reopened AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'tickets_reopened';

CREATE OR REPLACE VIEW v_kpi_ticket_category_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'ticket_category_mix';

CREATE OR REPLACE VIEW v_kpi_tickets_open_now AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM support_tickets WHERE status IN ('open','pending_customer');

CREATE OR REPLACE VIEW v_kpi_support_satisfaction AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'support_satisfaction';

CREATE OR REPLACE VIEW v_kpi_help_article_views_per_ticket AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'help_article_views_per_ticket';

CREATE OR REPLACE VIEW v_kpi_help_article_helpful_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'help_article_helpful_rate';

CREATE OR REPLACE VIEW v_kpi_ask_dynamisia_threads AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'ask_dynamisia_threads';

CREATE OR REPLACE VIEW v_kpi_dyna_drafts_per_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dyna_drafts_per_campaign';

CREATE OR REPLACE VIEW v_kpi_brief_sections_kept_as_drafted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brief_sections_kept_as_drafted';

CREATE OR REPLACE VIEW v_kpi_brief_sections_redrafted AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'brief_sections_redrafted';

CREATE OR REPLACE VIEW v_kpi_dyna_thumbs_up_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dyna_thumbs_up_rate';

CREATE OR REPLACE VIEW v_kpi_dyna_adoption AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dyna_adoption';

CREATE OR REPLACE VIEW v_kpi_dyna_translation_drafts_reviewed AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dyna_translation_drafts_reviewed';

CREATE OR REPLACE VIEW v_kpi_translate_button_use AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'translate_button_use';

CREATE OR REPLACE VIEW v_kpi_ai_requests_flagged_for_review AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'ai_requests_flagged_for_review';

CREATE OR REPLACE VIEW v_kpi_ai_cost_per_campaign AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'ai_cost_per_campaign';

CREATE OR REPLACE VIEW v_kpi_ai_latency_p90 AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'ai_latency_p90';

CREATE OR REPLACE VIEW v_kpi_safety_reports_received AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'safety_reports_received';

CREATE OR REPLACE VIEW v_kpi_safety_cases_open AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM safety_cases WHERE status IN ('open','investigating');

CREATE OR REPLACE VIEW v_kpi_median_safety_case_resolution AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_safety_case_resolution';

CREATE OR REPLACE VIEW v_kpi_safety_action_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'safety_action_mix';

CREATE OR REPLACE VIEW v_kpi_message_masking_events AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'message_masking_events';

CREATE OR REPLACE VIEW v_kpi_users_with_repeated_masking AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'users_with_repeated_masking';

CREATE OR REPLACE VIEW v_kpi_off_platform_payment_attempts AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'off_platform_payment_attempts';

CREATE OR REPLACE VIEW v_kpi_suspected_minor_reviews_filed AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'suspected_minor_reviews_filed';

CREATE OR REPLACE VIEW v_kpi_sign_ups_blocked_by_block_list AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'sign_ups_blocked_by_block_list';

CREATE OR REPLACE VIEW v_kpi_bans_executed AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'bans_executed';

CREATE OR REPLACE VIEW v_kpi_open_disputes AS
SELECT CURRENT_DATE AS metric_date, COUNT(*)::NUMERIC(18,4) AS value, COUNT(*)::NUMERIC(18,4) AS numerator,
       1::NUMERIC(18,4) AS denominator, COUNT(*)::BIGINT AS sample_size, NULL::CHAR(3) AS currency
FROM disputes WHERE status NOT IN ('resolved','closed');

CREATE OR REPLACE VIEW v_kpi_dispute_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dispute_rate';

CREATE OR REPLACE VIEW v_kpi_median_dispute_resolution_time AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'median_dispute_resolution_time';

CREATE OR REPLACE VIEW v_kpi_dispute_outcome_mix AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'dispute_outcome_mix';

CREATE OR REPLACE VIEW v_kpi_community_posts AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'community_posts';

CREATE OR REPLACE VIEW v_kpi_community_answered_rate AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'community_answered_rate';

CREATE OR REPLACE VIEW v_kpi_academy_lessons_completed AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'academy_lessons_completed';

CREATE OR REPLACE VIEW v_kpi_challenge_submissions AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'challenge_submissions';

CREATE OR REPLACE VIEW v_kpi_shop_purchases AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'shop_purchases';

CREATE OR REPLACE VIEW v_kpi_broadcasts_sent AS
SELECT CURRENT_DATE AS metric_date, NULL::NUMERIC(18,4) AS value, 0::NUMERIC(18,4) AS numerator, 0::NUMERIC(18,4) AS denominator, 0::BIGINT AS sample_size, NULL::CHAR(3) AS currency FROM metric_definitions WHERE metric_key = 'broadcasts_sent';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly') THEN
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staff_admin') THEN
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO staff_admin;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'worker') THEN
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO worker;
  END IF;
END $$;
