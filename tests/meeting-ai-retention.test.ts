import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks=vi.hoisted(()=>({aiAdmin:vi.fn()}));
vi.mock("@/lib/ai-service",()=>({aiAdmin:mocks.aiAdmin,reserveAiUsage:vi.fn(),openAiJson:vi.fn()}));
vi.mock("@/lib/meeting-ai/provider",()=>({selectedMeetingAiProvider:()=>({id:"openai"})}));
import { POST } from "@/app/api/meeting-ai/jobs/worker/route";

const originalSecret=process.env.MEETING_AI_WORKER_SECRET;
const originalRetention=process.env.MEETING_AI_AUDIO_RETENTION_DAYS;
afterEach(()=>{
  if(originalSecret===undefined)delete process.env.MEETING_AI_WORKER_SECRET;else process.env.MEETING_AI_WORKER_SECRET=originalSecret;
  if(originalRetention===undefined)delete process.env.MEETING_AI_AUDIO_RETENTION_DAYS;else process.env.MEETING_AI_AUDIO_RETENTION_DAYS=originalRetention;
  mocks.aiAdmin.mockReset();
});

describe("Meeting AI audio retention",()=>{
  it("deletes only old completed meeting audio when configured",async()=>{
    const id="11111111-1111-4111-8111-111111111111";
    const path=`${id}/part.wav`;
    const remove=vi.fn().mockResolvedValue({error:null});
    const update=vi.fn();
    const read={select:vi.fn().mockReturnThis(),not:vi.fn().mockReturnThis(),in:vi.fn().mockReturnThis(),lt:vi.fn().mockReturnThis(),order:vi.fn().mockReturnThis(),limit:vi.fn().mockReturnThis(),maybeSingle:vi.fn().mockResolvedValue({data:{id,recording_path:path,recording_parts:[{path}]},error:null})};
    const write={update,eq:vi.fn().mockReturnThis(),lt:vi.fn().mockResolvedValue({error:null})};
    update.mockReturnValue(write);
    const settings={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),single:vi.fn().mockResolvedValue({data:{enabled:true},error:null})};
    mocks.aiAdmin.mockReturnValue({rpc:vi.fn().mockResolvedValue({data:[],error:null}),from:vi.fn().mockReturnValueOnce(settings).mockReturnValueOnce(read).mockReturnValueOnce(write),storage:{from:vi.fn().mockReturnValue({remove})}});
    process.env.MEETING_AI_WORKER_SECRET="meeting-worker-test-secret";
    process.env.MEETING_AI_AUDIO_RETENTION_DAYS="30";
    const response=await POST(new NextRequest("http://localhost/api/meeting-ai/jobs/worker",{method:"POST",headers:{authorization:"Bearer meeting-worker-test-secret"}}));
    expect(response.status).toBe(200);
    expect((await response.json()).status).toBe("retention_cleaned");
    expect(remove).toHaveBeenCalledWith([path]);
    expect(update).toHaveBeenCalledWith({recording_path:null,recording_parts:[],recording_bytes:null,recording_mime:null});
  });
});
