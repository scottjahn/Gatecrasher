/** What the stress test shows: time left while it runs, then its report. */

export class StressPanel {
  private readonly banner = document.createElement('div');
  private readonly time = document.createElement('span');
  private readonly report = document.createElement('section');
  private readonly title = document.createElement('h1');
  private readonly text = document.createElement('pre');
  private readonly copy = button('Copy report', () => void this.copyText());

  constructor(parent: HTMLElement, stop: () => void, back: () => void) {
    this.banner.className = 'stress-banner';
    this.banner.append(this.time, button('Stop', stop));
    this.report.className = 'result stress-report';
    this.report.setAttribute('role', 'dialog');
    this.report.setAttribute('aria-label', 'Stress test report');
    this.report.append(this.title, this.text, this.copy, button('Back to the game', back));
    this.hide();
    parent.append(this.banner, this.report);
  }

  hide(): void {
    this.banner.hidden = true;
    this.report.hidden = true;
  }

  /** `left` is in seconds. */
  running(left: number): void {
    this.banner.hidden = false;
    this.report.hidden = true;
    const text = `Stress test: ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left`;
    if (this.time.textContent !== text) this.time.textContent = text;
  }

  finish(title: string, report: string): void {
    this.banner.hidden = true;
    this.report.hidden = false;
    this.title.textContent = title;
    this.text.textContent = report;
    this.copy.textContent = 'Copy report';
  }

  private async copyText(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.text.textContent ?? '');
      this.copy.textContent = 'Copied';
    } catch {
      this.copy.textContent = 'Copying is not allowed here';
    }
  }
}

function button(label: string, press: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.addEventListener('click', press);
  return element;
}
