# Multi-asset QC design release gate

## Invariants
- The existing qc_submit/qc_resubmit/qc_review/qc_forward RPCs still own workflow and scoring. A bundle adds media metadata, not output or QC rows.
- Each round points at an immutable reserved bundle URL. A forwarded round reuses the same bundle. A replacement changes only its version ID, never the logical asset ID.
- Existing external design links, video uploads and script reviews remain on their current routes.
- Uploads use a temporary presigned PUT, a server-side size/MIME/signature check and an immutable private R2 object. Read URLs are short-lived and checked via QC RLS.
- Only the service role writes uploaded version metadata. No browser service role key.
- The cleanup job defaults to dry-run. It claims version rows before removing media and retains metadata. Only explicit finish, SPV-layer ACC or ACC with SPV as target qualifies for final retention. An expired asset history cannot be forwarded.

## Before production
1. Run lint, typecheck, vitest, build and the migration against a disposable database; verify RPC/RLS as creator, assigned leader, other leader, SPV and anonymous.
2. Confirm R2 CORS permits the dashboard origin and PUT Content-Type; verify bucket lifecycle does not auto-expire qc-design/ active media. Verify service-role env is server-only. Set QC_DESIGN_ASSETS_ENABLED=false if the feature must remain off.
3. Browser QA: upload 1/5/20 images, failed PUT/retry, replace two of five assets, notes and old versions, forward, ACC, external link, video and script regressions. Test dark/light and mobile. Test actual marker coordinates after zoom/resize.
4. PDF currently uses native browser preview and page-level text notes; exact coordinate annotation and automatic page counts require a tested PDF renderer. Thumbnail uses the original private image with lazy loading, not generated thumbnail objects. Per-asset reviewed marks are session-only; formal decisions are per item.
5. Run authorized /api/cron/qc-design-cleanup?dry=1; review retention and test retry on a disposable bucket. Leave QC_DESIGN_CLEANUP_ENABLED unset until owner accepts the dry-run and lifecycle audit.
6. Do not merge or apply production migration before the above validation. Preserve any already-submitted assets if rollback is needed.

## Rollback
- Turn off new upload with QC_DESIGN_ASSETS_ENABLED=false and keep read access for submitted bundles.
- Disable cleanup by unsetting QC_DESIGN_CLEANUP_ENABLED.
- Before any asset has been created, rollback SQL may remove the new objects (see rollback file). Once assets exist, do not destructively drop their tables; keep additive schema and retain metadata. The previous UI will not understand bundle URLs, so do not roll it back while users have active design bundles without a migration/recovery plan.
