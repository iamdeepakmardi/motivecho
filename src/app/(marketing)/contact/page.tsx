export default function Contact() {
  return (
    <div className="container max-w-xl mx-auto py-24 px-4">
      <h1 className="text-4xl font-bold tracking-tight mb-8 text-center">
        Contact Us
      </h1>
      <form className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-medium">Name</label>
          <input
            className="w-full p-2 border rounded-md"
            placeholder="Jane Doe"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Email</label>
          <input
            className="w-full p-2 border rounded-md"
            type="email"
            placeholder="jane@example.com"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Message</label>
          <textarea
            className="w-full p-2 border rounded-md h-32"
            placeholder="How can we help?"
          />
        </div>
        <button className="w-full py-2 bg-primary text-primary-foreground rounded-md font-medium">
          Send Message
        </button>
      </form>
    </div>
  );
}
