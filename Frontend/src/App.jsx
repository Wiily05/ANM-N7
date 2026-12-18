import { AppShell } from './components/AppShell.jsx';
import { MailProvider, useMailStore } from './store/useMailStore.jsx';
import { AuthView } from './views/AuthView.jsx';
import { BackupRestoreView } from './views/BackupRestoreView.jsx';
import { ComposeView } from './views/ComposeView.jsx';
import { DecryptView } from './views/DecryptView.jsx';
import { InboxView } from './views/InboxView.jsx';
import { KeyManagerView } from './views/KeyManagerView.jsx';
import { ReaderView } from './views/ReaderView.jsx';

function WorkspaceRouter() {
  const { activeView, isUnlocked } = useMailStore();

  if (activeView === 'auth' || !isUnlocked) {
    return <AuthView />;
  }

  let content = <InboxView />;
  let searchPlaceholder = 'Tìm kiếm thư, người gửi, vân tay khóa...';

  if (activeView === 'reader') {
    content = <ReaderView />;
  } else if (activeView === 'compose') {
    content = <ComposeView />;
  } else if (activeView === 'decrypt') {
    content = <DecryptView />;
  } else if (activeView === 'keys') {
    content = <KeyManagerView />;
    searchPlaceholder = 'Tìm tên, email hoặc vân tay khóa...';
  } else if (activeView === 'backup') {
    content = <BackupRestoreView />;
  }

  return <AppShell searchPlaceholder={searchPlaceholder}>{content}</AppShell>;
}

export default function App() {
  return (
    <MailProvider>
      <WorkspaceRouter />
    </MailProvider>
  );
}
