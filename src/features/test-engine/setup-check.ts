// The camera and microphone half of "Check your set-up". Nothing here records,
// stores or sends anything: it opens the devices so the student can see that
// they work, and stops them.

export type Device = "camera" | "microphone";

export interface Opened<Stream> {
  camera: Stream | null;
  microphone: Stream | null;
  // Why each missing one is missing: a DOMException name, or "unsupported".
  cameraError: string | null;
  microphoneError: string | null;
}

type GetUserMedia<Stream> = (constraints: { audio?: boolean; video?: boolean }) => Promise<Stream>;

function errorName(error: unknown): string {
  return error instanceof Error || error instanceof DOMException ? error.name : "unknown";
}

// Both at once, so the browser asks once. When that fails, each on its own, so
// a computer with a camera and no microphone (or the reverse) still shows the
// one it has.
export async function openDevices<Stream>(getUserMedia: GetUserMedia<Stream> | undefined): Promise<Opened<Stream>> {
  if (!getUserMedia) {
    return { camera: null, cameraError: "unsupported", microphone: null, microphoneError: "unsupported" };
  }
  try {
    const both = await getUserMedia({ audio: true, video: true });
    return { camera: both, cameraError: null, microphone: both, microphoneError: null };
  } catch {
    const one = async (constraints: { audio?: boolean; video?: boolean }) => {
      try {
        return { error: null, stream: await getUserMedia(constraints) };
      } catch (error) {
        return { error: errorName(error), stream: null };
      }
    };
    const camera = await one({ video: true });
    const microphone = await one({ audio: true });
    return {
      camera: camera.stream,
      cameraError: camera.error,
      microphone: microphone.stream,
      microphoneError: microphone.error,
    };
  }
}

// What to do about it, in one line.
export function deviceHelp(error: string, device: Device): string {
  switch (error) {
    case "unsupported":
      return `This browser cannot open the ${device}. Use the latest Chrome, or continue without it.`;
    case "NotAllowedError":
    case "SecurityError":
      return `The ${device} is blocked. Allow it from the icon in the address bar, then press Try again.`;
    case "NotFoundError":
    case "OverconstrainedError":
      return `No ${device} found. Plug one in, then press Try again.`;
    case "NotReadableError":
    case "AbortError":
      return `The ${device} may be busy. Close other call or camera apps, then press Try again.`;
    default:
      return `The ${device} did not start. Press Try again.`;
  }
}
