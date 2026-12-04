import { Component, useEffect, type ReactNode } from 'react';
import { canGoBack, goBack, match, navigate, useRoute } from './app/router';
import { ToastProvider } from './app/ui';
import { onTossBack } from './services/platform';
import { storage } from './services/storage';
import { HomeScreen, Splash, Start } from './screens/Intro';
import { Wizard } from './screens/Wizard';
import { Analyzing, SampleLoader } from './screens/Analyzing';
import { CompareScreen, JobsScreen, ResultSummary, RoadmapScreen, SaveScreen, TasksScreen, WeatherScreen } from './screens/Result';
import { ReportScreen } from './screens/Report';
import { AboutScreen, HistoryScreen, MyScreen, PrivacyScreen, SettingsScreen } from './screens/My';

function Routes() {
  const { path, query } = useRoute();
  let m: Record<string, string> | null;
  if (path === '/') return storage.isOnboarded() ? <Redirect to="/home" /> : <Splash />;
  if (path === '/splash') return <Splash />;
  if (path === '/start') return <Start />;
  if (path === '/home') return <HomeScreen />;
  if ((m = match('/input/:step', path))) {
    const step = Math.min(4, Math.max(1, Number(m.step) || 1));
    return <Wizard key={step} step={step} />;
  }
  if (path === '/analyzing') return <Analyzing />;
  if (path === '/sample') return <SampleLoader />;
  if ((m = match('/r/:id', path))) return <ResultSummary key={m.id} id={m.id} />;
  if ((m = match('/r/:id/weather', path))) return <WeatherScreen id={m.id} />;
  if ((m = match('/r/:id/tasks', path))) return <TasksScreen id={m.id} />;
  if ((m = match('/r/:id/jobs', path))) return <JobsScreen id={m.id} />;
  if ((m = match('/r/:id/roadmap', path))) return <RoadmapScreen key={m.id} id={m.id} />;
  if ((m = match('/r/:id/compare', path))) return <CompareScreen id={m.id} />;
  if ((m = match('/r/:id/save', path))) return <SaveScreen id={m.id} />;
  if ((m = match('/r/:id/report', path))) return <ReportScreen id={m.id} autoPdf={query.get('pdf') === '1'} />;
  if (path === '/my') return <MyScreen />;
  if (path === '/history') return <HistoryScreen />;
  if (path === '/settings') return <SettingsScreen />;
  if (path === '/about') return <AboutScreen />;
  if (path === '/privacy') return <PrivacyScreen />;
  return <Redirect to="/home" />;
}

function Redirect({ to }: { to: string }) {
  useEffect(() => navigate(to, { replace: true }), [to]);
  return null;
}

/** 화면 오류 때 흰 화면 대신 안내를 보여 준다. */
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="card" style={{ margin: 24 }}>
        <p>화면을 불러오지 못했어요. 저장된 결과는 그대로 있어요.</p>
        <button
          type="button"
          className="btn btn-dark"
          onClick={() => {
            location.hash = '#/home';
            location.reload();
          }}
        >
          처음 화면으로
        </button>
      </div>
    );
  }
}

export default function App() {
  // 토스 시스템 뒤로가기: 앱 안에 뒤로 갈 화면이 있으면 이동, 첫 화면이면 미니앱 종료
  useEffect(() => {
    let off = () => {};
    void onTossBack(() => {
      if (canGoBack()) {
        goBack();
        return true;
      }
      return false;
    })
      .then((f) => (off = f))
      .catch(() => {});
    return () => off();
  }, []);
  return (
    <ToastProvider>
      <ErrorBoundary>
        <Routes />
      </ErrorBoundary>
    </ToastProvider>
  );
}
