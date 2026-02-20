import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Wrap from './pages/Wrap';
import Bridge from './pages/Bridge';
import Admin from './pages/Admin';
import Deploy from './pages/Deploy';

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/wrap" element={<Wrap />} />
        <Route path="/bridge" element={<Bridge />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/deploy" element={<Deploy />} />
      </Routes>
    </Layout>
  );
}

export default App;

