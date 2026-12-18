import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { ContentSaveForm } from "@/features/curriculum/components/content-save-form";
import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import {
  Panel,
  WorkPopup,
  PanelLink,
  SubmitButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Toast,
} from "@/shared/ui";

import { addVideoAction, refreshVideoAction } from "../actions/videos";
import type { VideoPage } from "../queries/list-videos";
import {
  formatDuration,
  videoMessages,
  videosPageSize,
  videoStatusLabels,
  type VideoMessage,
} from "../video";
import { VideoUploadForm } from "./video-upload-form";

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

// A success shows as v9's toast; a refusal stays on the page.
const videoToasts = {
  added: videoMessages.added.text,
  refreshed: videoMessages.refreshed.text,
  "upload-ready": videoMessages["upload-ready"].text,
};

// A refused add re-opens its drawer, where the reason sits beside the field.
const addErrors = new Set<VideoMessage>(["add-failed", "bad-id", "not-found"]);

interface VideosScreenProps {
  message: VideoMessage | null;
  panel: string | undefined;
  profile: Profile;
  videos: VideoPage;
}

export function VideosScreen({ message, panel, profile, videos }: VideosScreenProps) {
  const { page, pageCount, rows, total } = videos;
  const firstOnPage = total === 0 ? 0 : (page - 1) * videosPageSize + 1;
  const lastOnPage = (page - 1) * videosPageSize + rows.length;
  const topError = message && videoMessages[message].error && !addErrors.has(message) ? videoMessages[message] : null;

  return (
    <RoleShell
      actions={
        <>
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

      {topError ? (
        <p className="notice notice--error" role="alert">
          {topError.text}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <section className="panel">
          <p className="panel-empty">No videos yet. Upload one, or add one from VdoCipher.</p>
        </section>
      ) : (
        <section className="panel">
          <ScrollPanel height={rows.length > 15 ? "max(12rem, calc(100dvh - 290px))" : "auto"} label="Videos">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Video</TableHeaderCell>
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
                        {row.status === "ready" ? (
                          <Link href={`/admin/videos/${row.id}`}>
                            <strong>{row.title}</strong>
                          </Link>
                        ) : (
                          <strong>{row.title}</strong>
                        )}
                      </div>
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
                        <span className={`pill ${row.status === "ready" ? "moss" : "honey"}`}>
                          {videoStatusLabels[row.status]}
                        </span>
                        <ContentSaveForm action={refreshVideoAction} messages={videoMessages}>
                          {row.status === "ready" ? null : (<>
                            <input name="videoId" type="hidden" value={row.id} />
                            <SubmitButton compact pendingLabel="Checking…" variant="ghost">
                              Refresh status
                            </SubmitButton>
                          </>)}
                        </ContentSaveForm>
                      </div>
                    </TableCell>
                    <TableCell>{formatDay(row.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollPanel>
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
                <Link href={`/admin/videos?page=${page - 1}`} rel="prev">
                  Previous
                </Link>
              ) : (
                <span>Previous</span>
              )}
              <span>
                Page {page} of {pageCount}
              </span>
              {page < pageCount ? (
                <Link href={`/admin/videos?page=${page + 1}`} rel="next">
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
