import { describe, expect, it, vi } from "vitest";
import { enqueueFollowupAnalysis } from "@/lib/meeting-ai/auto-chain";
import type { aiAdmin } from "@/lib/ai-service";

function adminFor(nextMeeting:{transcript:string;analysis:unknown;process_status:string},activeIds:string[]=[],insertError:null|{message:string}=null){
  const insert=vi.fn().mockResolvedValue({error:insertError});
  const update=vi.fn().mockImplementation(()=>({eq:()=>({eq:async()=>({error:null})})}));
  const from=vi.fn()
    .mockReturnValueOnce({select:()=>({eq:()=>({single:async()=>({data:nextMeeting,error:null})})})})
    .mockReturnValueOnce({select:()=>({eq:()=>({eq:()=>({in:()=>({limit:async()=>({data:activeIds.map(id=>({id})),error:null})})})})})});
  if(!activeIds.length)from.mockReturnValueOnce({insert});
  from.mockReturnValueOnce({update});
  return {admin:{from} as unknown as ReturnType<typeof aiAdmin>,from,insert,update};
}

describe("Meeting AI automatic analysis",()=>{
  it("queues one analysis after transcription and advances status",async()=>{
    const {admin,insert,update}=adminFor({transcript:"Meeting notes",analysis:null,process_status:"transcribed"});
    expect(await enqueueFollowupAnalysis(admin,"meeting-id","user-id")).toBe(true);
    expect(insert).toHaveBeenCalledWith({meeting_id:"meeting-id",user_id:"user-id",operation:"analyze"});
    expect(update).toHaveBeenCalledWith({process_status:"queued",process_error:null});
  });

  it("does not queue another analysis when one is active",async()=>{
    const {admin,from}=adminFor({transcript:"Meeting notes",analysis:null,process_status:"transcribed"},["existing-job"]);
    expect(await enqueueFollowupAnalysis(admin,"meeting-id","user-id")).toBe(true);
    expect(from).toHaveBeenCalledTimes(3);
  });

  it("does not analyze a meeting without a fresh transcript",async()=>{
    const {admin,from}=adminFor({transcript:"",analysis:null,process_status:"transcribed"});
    expect(await enqueueFollowupAnalysis(admin,"meeting-id","user-id")).toBe(false);
    expect(from).toHaveBeenCalledTimes(1);
  });
});
