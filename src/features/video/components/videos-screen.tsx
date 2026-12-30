import Link from "next/link";

import { ListSearch } from "@/features/admin/components/list-search";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { ContentSaveForm, ContentSaveGroup, GroupedContentSaveForm } from "@/features/curriculum/components/content-save-form";
import {
  Panel,
  PanelLink,
  SubmitButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Toast,
  WorkPopup,
} from "@/shared/ui";

import { addVideoAction, refreshVideoAction } from "../actions/videos";
import {
  buildVideosHref,
  videoFilterLabels,
  videoFilters,
  type VideoFilters,
} from "../list-params";
import type { VideoPage } from "../queries/list-videos";
import {
  formatDuration,
  formatVideoId,
  isProcessingVideoStatus,
  isSlowVideo,
  processingNote,
  slowNote,
  videoMessages,
  videosPageSize,
  videoStatusLabels,
  waitingNote,
  type VideoMessage,
} from "../video";
import type { VideoUsage } from "../video-usage";
import { VideoUploadForm } from "./video-upload-form";
import { VideosAutoRefresh } from "./videos-auto-refresh";

// The page heading, shared with the loading skeleton.
export const videosHeading = "Videos";

// v9's dates: "14th Oct ’26".
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata", year: "2-digit" });

function ordinal(day: number): string {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${suffix}`;
}

function formatDay(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const parts = Object.fromEntries(dayFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return `${ordinal(Number(parts.day))} ${parts.month.replace("Sept", "Sep")} ’${parts.year}`;
}

function UsageLinks({ usage }: { usage: VideoUsage | undefined }) {
  const parts = [
    ...(usage?.courses ?? []).map((course) => ({
      href: `/admin/${course.kind === "ars_process" ? "ars" : "courses"}/${course.id}`,
      key: `course-${course.id}`,
      label: course.title,
      note: null,
    })),
    ...(usage?.modules ?? []).map((module) => ({
      href: `/admin/modules/${module.id}`,
      key: `module-${module.id}`,
      label: module.title,
      note: "module",
    })),
  ];
  if (parts.length === 0) return <span className="muted">Not used</span>;
  return (
    <>
      {parts.map((part) => (
        <div key={part.key} style={{ marginBlock: "0.35rem" }}>
          <Link href={part.href}>{part.label}</Link>
          {part.note ? <span className="muted"> {part.note}</span> : null}
        </div>
      ))}
    </>
  );
}

// A success shows as v9's toast; a refusal stays on the page.
const videoToasts = {
  added: videoMessages.added.text,
  refreshed: videoMessages.refreshed.text,
  "upload-ready": videoMessages["upload-ready"].text,
};

// A refused add re-opens its drawer, where the reason sits beside the field.
const addErrors = new Set<VideoMessage>(["add-failed", "bad-id", "not-found"]);

interface VideosScreenProps {
  filters: VideoFilters;
  message: VideoMessage | null;
  panel: string | undefined;
  profile: Profile;
  usage: Map<number, VideoUsage>;
  videos: VideoPage;
}

export function VideosScreen({ filters, message, panel, profile, usage, videos }: VideosScreenProps) {
  const { page, pageCount, rows, total } = videos;
  const firstOnPage = total === 0 ? 0 : (page - 1) * videosPageSize + 1;
  const lastOnPage = (page - 1) * videosPageSize + rows.length;
  const topError = message && videoMessages[message].error && !addErrors.has(message) ? videoMessages[message] : null;
  const processingIds = rows.filter((row) => isProcessingVideoStatus(row.status)).map((row) => row.id);
  // A stuck upload would be asked about for ever, so only the button asks for it.
  const now = Date.now();
  const autoIds = rows.filter((row) => isProcessingVideoStatus(row.status) && !isSlowVideo(row, now)).map((row) => row.id);
  const filtered = Boolean(filters.search || filters.filter !== "all");

  const chips = videoFilters.map((filter) => ({
    current: filters.filter === filter,
    href: buildVideosHref({ filter, page: 1, search: filters.search }),
    label: videoFilterLabels[filter],
  }));

  return (
    <RoleShell
      actions={
        <>
          <Link className="button button--ghost" href="/admin/videos/ratings">Class ratings</Link>
          <PanelLink className="button button--secondary" name="add-video" title="Add a video from VdoCipher">
            Add from VdoCipher
          </PanelLink>
          <PanelLink className="button button--primary" kind="work" name="upload-video" title="Upload a video">
            <Icon name="upload" />
            Upload
          </PanelLink>
        </>
      }
      heading={videosHeading}
      profile={profile}
      title="Videos"
    >
      <Toast messages={videoToasts} />

      <VideosAutoRefresh videoIds={autoIds} />

      {topError ? (
        <p className="notice notice--error" role="alert">
          {topError.text}
        </p>
      ) : null}

      <ContentSaveGroup action={refreshVideoAction} messages={videoMessages}>
      <ListSearch
        action="/admin/videos"
        chips={chips}
        clearHref={buildVideosHref({ filter: filters.filter, page: 1, search: "" })}
        defaultValue={filters.search}
        hidden={filters.filter !== "all" ? { filter: filters.filter } : {}}
        label="Search videos by title or ID"
        placeholder="Search by title or ID, like V0036"
      >
        {processingIds.length > 0 ? (
          <GroupedContentSaveForm>
            {processingIds.map((id) => (
              <input key={id} name="videoId" type="hidden" value={id} />
            ))}
            <SubmitButton compact pendingLabel="Checking…" variant="ghost">
              Refresh status
            </SubmitButton>
          </GroupedContentSaveForm>
        ) : null}
      </ListSearch>
      </ContentSaveGroup>

      {rows.length === 0 ? (
        <section className="panel">
          <p className="panel-empty">
            {filtered
              ? "No video matches that search or filter. Try a different search or clear the filters."
              : "No videos yet. Upload one, or add one from VdoCipher."}
          </p>
        </section>
      ) : (
        <section className="panel">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Video</TableHeaderCell>
                <TableHeaderCell>Used in</TableHeaderCell>
                <TableHeaderCell>Length</TableHeaderCell>
                <TableHeaderCell>Processing status</TableHeaderCell>
                <TableHeaderCell>Date added</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="admin-title-cell">
                      <span aria-hidden="true" className="admin-typ admin-typ--video">
                        <Icon name="play" />
                      </span>
                      <div>
                        {row.status === "ready" ? (
                          <Link href={`/admin/videos/${row.id}`}>
                            <strong>{row.title}</strong>
                          </Link>
                        ) : (
                          <strong>{row.title}</strong>
                        )}
                        <span className="cell-sub">
                          <code>{formatVideoId(row.id)}</code>
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <UsageLinks usage={usage.get(row.id)} />
                  </TableCell>
                  <TableCell>
                    {row.durationSeconds === null ? (
                      <span className="muted">Not ready</span>
                    ) : (
                      formatDuration(row.durationSeconds)
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="admin-videos__status">
                      <span
                        className={`pill ${row.status === "ready" ? "moss" : isSlowVideo(row, now) ? "clay" : "honey"}`}
                      >
                        {videoStatusLabels[row.status]}
                      </span>
                    </div>
                    {isSlowVideo(row, now) ? (
                      <span className="cell-sub" style={{ maxWidth: "17rem" }}>
                        {slowNote} <Link href={`/admin/delete/video/${row.id}`}>Delete video</Link>
                      </span>
                    ) : isProcessingVideoStatus(row.status) ? (
                      <span className="cell-sub" style={{ maxWidth: "17rem" }}>{row.status === "pre_upload" ? waitingNote : processingNote.replace("Processing. ", "")}</span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <span style={{ whiteSpace: "nowrap" }}>{formatDay(row.createdAt)}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      {total === 0 ? null : (
        <nav aria-label="Pagination" className="pagination">
          <span className="pagination__count">
            Showing {firstOnPage}-{lastOnPage} of {total} videos
          </span>
          {pageCount > 1 ? (
            <>
              {page > 1 ? (
                <Link
                  href={buildVideosHref({
                    filter: filters.filter,
                    page: page - 1,
                    search: filters.search,
                  })}
                  rel="prev"
                >
                  Previous
                </Link>
              ) : (
                <span>Previous</span>
              )}
              <span>
                Page {page} of {pageCount}
              </span>
              {page < pageCount ? (
                <Link
                  href={buildVideosHref({
                    filter: filters.filter,
                    page: page + 1,
                    search: filters.search,
                  })}
                  rel="next"
                >
                  Next
                </Link>
              ) : (
                <span>Next</span>
              )}
            </>
          ) : null}
        </nav>
      )}

      <WorkPopup current={panel} drop={["view"]} name="upload-video" title="Upload a video">
        <VideoUploadForm />
      </WorkPopup>

      <Panel current={panel} drop={["view"]} name="add-video" title="Add a video from VdoCipher">
        {message && addErrors.has(message) ? (
          <p className="notice notice--error" role="alert">
            {videoMessages[message].text}
          </p>
        ) : null}
        <p className="muted">
          Paste the video id from the VdoCipher dashboard. Its length and status are read from VdoCipher.
        </p>
        <ContentSaveForm action={addVideoAction} messages={videoMessages} className="stack-form">
          <label className="field">
            <span className="field__label">VdoCipher video id</span>
            <input
              className="input"
              maxLength={32}
              minLength={32}
              name="vdocipherId"
              pattern="[0-9a-fA-F]{32}"
              required
              type="text"
            />
          </label>
          <label className="field">
            <span className="field__label">Title (optional; VdoCipher&apos;s title if blank)</span>
            <input className="input" maxLength={200} name="title" type="text" />
          </label>
          <SubmitButton pendingLabel="Adding…">Add video</SubmitButton>
        </ContentSaveForm>
      </Panel>
    </RoleShell>
  );
}
