export default function Pricing() {
  return (
    <div className="container max-w-5xl mx-auto py-24 px-4">
      <div className="text-center space-y-4 mb-16">
        <h1 className="text-4xl font-bold tracking-tight">
          Simple, transparent pricing
        </h1>
        <p className="text-xl text-muted-foreground">
          Start for free, upgrade when you need more power.
        </p>
      </div>
      <div className="grid md:grid-cols-3 gap-8">
        {[
          {
            name: "Starter",
            price: "Free",
            desc: "Monitor up to 3 competitors.",
          },
          {
            name: "Pro",
            price: "$49/mo",
            desc: "Monitor up to 10 competitors, hourly scans.",
          },
          {
            name: "Enterprise",
            price: "Custom",
            desc: "Unlimited competitors, custom reporting.",
          },
        ].map((p) => (
          <div
            key={p.name}
            className="p-8 border rounded-lg bg-card shadow-sm text-center"
          >
            <h3 className="text-2xl font-semibold mb-2">{p.name}</h3>
            <div className="text-3xl font-bold mb-4">{p.price}</div>
            <p className="text-muted-foreground mb-8">{p.desc}</p>
            <button className="w-full py-2 bg-primary text-primary-foreground rounded-md font-medium">
              Get Started
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
