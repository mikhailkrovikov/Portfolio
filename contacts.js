const email = "mikhailkrovikov@gmail.com";
const telegram = "https://t.me/MKrovikov";
const resumePath = "resume.pdf";

function createLink(label, href) {
  const link = document.createElement("a");
  link.textContent = label;
  link.href = href;
  return link;
}

function addContact(label, href) {
  const item = document.createElement("li");
  item.append(createLink(label, href));
  document.querySelector("#links").append(item);
}

if (email) addContact(email, "mailto:" + email);
if (telegram) addContact("Telegram", telegram);

const resumeButton = document.querySelector("#resume");
const envelope = document.createElement("span");
envelope.className = "resume-envelope";
envelope.setAttribute("aria-hidden", "true");
resumeButton.classList.add("resume-letter");
resumeButton.prepend(envelope);

if (resumePath) {
  const download = createLink("", resumePath);
  download.className = resumeButton.className;
  download.append(...resumeButton.childNodes);
  download.download = "";
  resumeButton.replaceWith(download);
}
