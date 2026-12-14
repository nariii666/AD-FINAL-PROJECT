import {Routes, Route, Navigate} from "react-router-dom";

import MainLayout from "./layouts/mainLayout";

import Login from "./pages/login";
import Register from "./pages/register";
import Home from "./pages/homepage";
import Exchange from "./pages/exchange";
import Profile from "./pages/profie";
import History from "./pages/history";
import Inbox from "./pages/inbox";
import Swap from "./pages/swap";
import ItemDetails from "./pages/itemdetails";
import Points from "./components/pointsystem";
import AddItem from "./pages/additem";

export default function App() {

    return (
        <Routes>
            <Route path="/login" element={<Login />}/>
            <Route path="/register" element={<Register />}/>
            <Route element={<MainLayout />}>
            <Route index element={<Home />}/>
            <Route path="/exchange" element={<Exchange />}/>
            <Route path="/profile" element={<Profile />}/>
            <Route path="/history" element={<History />}/>
            <Route path="/inbox" element={<Inbox />}/>
            <Route path="/inbox/:userId" element={<Inbox />} />
            <Route path="/swap" element={<Swap />} />
            <Route path="/items/:id" element={<ItemDetails />}/>
            <Route path="/points" element={<Points />}/>
            <Route path="/add-item" element={<AddItem />}/>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />}/>
        </Routes>
    );
}
