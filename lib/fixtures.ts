import type { Channel } from "@/lib/agents/types";

export type Sample = {
  id: string;
  title: string;
  channel: Exclude<Channel, "audio">;
  trade: string;
  premise: string;
  text: string;
};

const banner = "FICTIONAL SAMPLE — not a real customer, address, phone number, or business.";

export const samples: Sample[] = [
  {
    id: "northline-heat",
    title: "Northline Heating",
    channel: "transcript",
    trade: "HVAC call",
    premise: "No heat, an older adult at home, and a window that is still too vague.",
    text: `${banner}

Representative: Northline Heating, this is Andre. How can I help you?
Customer: Hi, this is Helen Cho. The heat is out at my mom's house and she's 81, so I don't want her there overnight with no heat.
Representative: I'm sorry you're dealing with that, Helen. Is anyone in the house right now?
Customer: She's there with a space heater in the living room. The address is 418 West Alder Street in Maple Grove.
Representative: Thank you. What happens when you turn the thermostat up?
Customer: The blower runs for a minute and then it stops. The thermostat is set to 68 and the house is at 61. There's no error light I can see.
Representative: That sounds like the furnace is trying to start and shutting itself off. We should not keep restarting it. I can put a technician on the afternoon route.
Customer: Afternoon is a long time. Can you tell me a window?
Representative: The board says sometime between noon and six. I'll have dispatch text you when the tech is thirty minutes out. The callback number I have is 555-014-2281.
Customer: That's my cell. The furnace is a gray unit in the basement, but I don't know the brand.
Representative: I'll note the brand as unknown. If the space heater is the only heat, keep it on a hard floor and away from blankets. If she feels faint or the house drops under 55, call emergency services. We'll see you this afternoon.
Customer: Okay. Please don't forget her.
Representative: We won't. You're on the afternoon route, and dispatch will text 555-014-2281.`,
  },
  {
    id: "bramble-dental",
    title: "Bramble Dental",
    channel: "transcript",
    trade: "Clinic front desk",
    premise: "A cracked crown, a kidney constraint, and a callback with no time.",
    text: `${banner}

Representative: Bramble Dental, hold on. Okay, what do you need?
Customer: This is Marcus Ellison. My crown on the upper left cracked at lunch and it's sharp against my tongue. I'm also supposed to avoid ibuprofen because of my kidney thing.
Representative: Crowns crack, yeah. We might be able to squeeze you in next week.
Customer: Next week? It really hurts when I drink anything cold. Can someone look at it today or tomorrow?
Representative: The doctor is booked. Someone will call you back.
Customer: Who, and about when? My number is 555-019-7740. I can come after 3 today.
Representative: Just stay by the phone. And don't eat on that side, I guess.
Customer: I mentioned the kidney issue because I don't know what I can take for the pain.
Representative: Take whatever you normally take. We will call.`,
  },
  {
    id: "harbor-pine",
    title: "Harbor & Pine",
    channel: "email",
    trade: "Messy catering email",
    premise: "A buried allergy note, two possible Saturdays, and a reply that ignores both.",
    text: `${banner}

From: jules.okonkwo@example.com
To: hello@harborandpine.example
Subject: saturday?? kids + nuts question

hi — so my sister's thing is this Saturday (I think the 12th, or maybe the 19th, the invite says 12th) at the community room on 2nd. we need food for around 40 but my aunt might bring extra people, could be 50. two kids have peanut allergies and one adult is gluten free, not celiac just prefers it. can you do a lunch buffet, nothing fancy, budget is whatever is reasonable, maybe under 800 if that is possible? I never heard back from the form. my phone is 555-013-6604, text is better. do you need a deposit this week? — Jules Okonkwo

From: sam@harborandpine.example
To: jules.okonkwo@example.com
Subject: Re: saturday?? kids + nuts question

Hi Jules, we can do Saturday. I'll put you down. Thanks, Sam`,
  },
];

export function sampleById(id: string): Sample | undefined {
  return samples.find((sample) => sample.id === id);
}
