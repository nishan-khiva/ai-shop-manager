
import { Menu, Bell, Search, User } from "lucide-react";

const Navbar = ({ setIsOpen }) => {
  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6 lg:px-8">

      <div className="flex items-center gap-4">
        <button
          onClick={() => setIsOpen(true)}
          className="rounded-lg p-2 hover:bg-gray-100 lg:hidden"
        >
          <Menu size={23} />
        </button>

        <div>
          <h2 className="text-lg font-bold text-gray-800">
            Welcome Back!
          </h2>
          <p className="hidden text-xs text-gray-500 sm:block">
            Manage your shop with AI
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-5">
        <div className="hidden items-center gap-2 rounded-xl bg-gray-100 px-3 py-2 md:flex">
          <Search size={18} className="text-gray-400" />
          <input
            placeholder="Search..."
            className="w-36 bg-transparent text-sm outline-none"
          />
        </div>

        <button className="relative rounded-xl p-2 hover:bg-gray-100">
          <Bell size={21} className="text-gray-600" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
        </button>

        <div className="flex items-center gap-2 border-l border-gray-200 pl-3 sm:pl-5">
          <div className="rounded-full bg-blue-100 p-2 text-blue-600">
            <User size={20} />
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-gray-800">Admin</p>
            <p className="text-xs text-gray-500">Shop Owner</p>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
