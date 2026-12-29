import { createServer } from "node:http";

/** Stands in for Apify in tests, so running them costs nothing. */
export function fakeApify() {
  const calls = [];
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const input = raw ? JSON.parse(raw) : null;
    calls.push({ url: req.url, auth: req.headers.authorization, input });
    const send = (status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
    if (req.url.includes("/users/me/limits"))
      return send(200, { data: { current: { monthlyUsageUsd: 0.42 }, limits: { maxMonthlyUsageUsd: 5 } } });
    const text = JSON.stringify(input);
    if (text.includes("nocredit")) return send(402, { error: { type: "monthly-usage-hard-limit-exceeded" } });
    if (text.includes("missing")) return send(201, []);
    if (req.url.includes("instagram-scraper"))
      return send(201, [{ videoUrl: "https://scontent.cdninstagram.com/v/reel.mp4", displayUrl: "https://scontent.cdninstagram.com/v/cover.jpg", caption: "Sample caption for a reel", ownerUsername: "sample_creator" }]);
    if (req.url.includes("instagram-profile-scraper"))
      return send(201, [{ username: input.usernames[0], fullName: "Sample Name", private: false, postsCount: 128, followersCount: 15400, followsCount: 310, biography: "Sample bio",
        latestPosts: Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, shortCode: `post${i}`, caption: `Sample post ${i + 1}`, displayUrl: `https://scontent.cdninstagram.com/p${i}.jpg`,
          ...(i === 1 && { videoUrl: "https://scontent.cdninstagram.com/p1.mp4" }), childPosts: i === 0 ? [0, 1, 2].map((n) => ({ id: `c${n}`, displayUrl: `https://scontent.cdninstagram.com/c${n}.jpg` })) : [] })), profilePicUrl: "https://scontent.cdninstagram.com/s.jpg", profilePicUrlHD: "https://scontent.cdninstagram.com/hd.jpg" }]);
    if (req.url.includes("stories-highlights")) {
      const item = (id) => ({ id, imageUrl: `https://scontent.cdninstagram.com/${id}.jpg`, videoUrl: null });
      return send(201, text.includes("private_one") ? [{ username: "private_one", status: "private", stories: [], highlights: [] }]
        : [{ status: "ok", stories: [item("s1"), item("s2"), item("s3")], highlights: [{ highlightId: "h1", title: "Travel", coverImageUrl: "https://scontent.cdninstagram.com/h.jpg", items: [item("a"), item("b")] }, { highlightId: "h2", title: "Food", coverImageUrl: null, items: [item("d")] }] }, { recordType: "runSummary" }]);
    }
    return send(201, [{ input: input.profiles[0], fullName: "Sample Person", headline: "Full stack developer", location: "Bengaluru, India", followersCount: 2300, pictureUrl: "https://s3.b2b-enrichment.com/people/images/p.jpg?Expires=1&Signature=x%3D", coverImageUrl: "https://media.licdn.com/b.jpg", about: "Sample about text.",
      experience: [{ title: "Developer", company: "Sample Company", startDate: "2024-02", current: true }, { title: "Associate", company: "Another Company", startDate: "2022-10", endDate: "2024-02" }],
      education: [{ school: "Sample College", degree: "BTech", startYear: 2018, endYear: 2022 }], skills: ["Angular", { name: "TypeScript" }] }]);
  });
  return { calls, listen: (port) => new Promise((r) => server.listen(port, r)), close: () => server.close() };
}
